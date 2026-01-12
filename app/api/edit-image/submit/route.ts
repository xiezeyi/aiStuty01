import { NextRequest, NextResponse } from 'next/server'
import crypto from 'crypto'
import { Buffer } from 'buffer'

const ACCESS_KEY_ID = process.env.VOLCENGINE_ACCESS_KEY_ID || ""
const SECRET_ACCESS_KEY = process.env.VOLCENGINE_SECRET_ACCESS_KEY || ""
const REGION = process.env.VOLCENGINE_REGION || "cn-north-1"
const SERVICE = process.env.VOLCENGINE_SERVICE || "cv"
const API_ENDPOINT = process.env.VOLCENGINE_API_ENDPOINT || "https://visual.volcengineapi.com"

/**
 * 生成火山引擎API签名
 */
function generateSignature(
  method: string,
  uri: string,
  query: string,
  headers: Record<string, string>,
  payload: string
): string {
  // 1. 创建规范请求
  const canonicalHeaders = Object.keys(headers)
    .sort()
    .map(key => `${key.toLowerCase()}:${headers[key].trim()}`)
    .join('\n')
  
  const signedHeaders = Object.keys(headers)
    .sort()
    .map(key => key.toLowerCase())
    .join(';')
  
  const hashedPayload = crypto.createHash('sha256').update(payload).digest('hex')
  
  const canonicalRequest = [
    method,
    uri,
    query,
    canonicalHeaders,
    '',
    signedHeaders,
    hashedPayload
  ].join('\n')
  
  // 2. 创建待签名字符串
  const now = new Date()
  const timestamp = now.toISOString().replace(/[:\-]|\.\d{3}/g, '')
  const date = timestamp.slice(0, 8)
  const credentialScope = `${date}/${REGION}/${SERVICE}/request`
  
  const stringToSign = [
    'HMAC-SHA256',
    timestamp,
    credentialScope,
    crypto.createHash('sha256').update(canonicalRequest).digest('hex')
  ].join('\n')
  
  // 3. 计算签名
  const kDate = crypto.createHmac('sha256', SECRET_ACCESS_KEY).update(date).digest()
  const kRegion = crypto.createHmac('sha256', kDate).update(REGION).digest()
  const kService = crypto.createHmac('sha256', kRegion).update(SERVICE).digest()
  const kSigning = crypto.createHmac('sha256', kService).update('request').digest()
  const signature = crypto.createHmac('sha256', kSigning).update(stringToSign).digest('hex')
  
  return signature
}

/**
 * 生成Authorization Header
 */
function generateAuthHeader(
  method: string,
  uri: string,
  query: string,
  headers: Record<string, string>,
  payload: string
): string {
  const now = new Date()
  const timestamp = now.toISOString().replace(/[:\-]|\.\d{3}/g, '')
  const date = timestamp.slice(0, 8)
  const credentialScope = `${date}/${REGION}/${SERVICE}/request`
  
  const signature = generateSignature(method, uri, query, headers, payload)
  const signedHeaders = Object.keys(headers)
    .sort()
    .map(key => key.toLowerCase())
    .join(';')
  
  return `HMAC-SHA256 Credential=${ACCESS_KEY_ID}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { prompt, binary_data_base64, image_urls, seed, scale, width, height } = body

    if (!prompt) {
      return NextResponse.json(
        { error: '提示词不能为空' },
        { status: 400 }
      )
    }

    // 图生图需要图片输入
    if (!binary_data_base64 && !image_urls) {
      return NextResponse.json(
        { error: '请上传图片或提供图片URL' },
        { status: 400 }
      )
    }

    // 验证binary_data_base64格式
    if (binary_data_base64) {
      const base64Array = Array.isArray(binary_data_base64) ? binary_data_base64 : [binary_data_base64]
      if (base64Array.length === 0) {
        return NextResponse.json(
          { error: '图片数据不能为空' },
          { status: 400 }
        )
      }
      // 验证每个base64字符串
      for (const base64 of base64Array) {
        if (typeof base64 !== 'string' || base64.length === 0) {
          return NextResponse.json(
            { error: '无效的base64数据格式' },
            { status: 400 }
          )
        }
      }
    }

    const action = "CVSync2AsyncSubmitTask"
    const version = "2022-08-31"
    const url = `${API_ENDPOINT}?Action=${action}&Version=${version}`

    const requestBody: any = {
      req_key: "jimeng_i2i_v30",
      prompt: prompt,
      seed: seed ?? -1,
      scale: scale ?? 0.5
    }

    // 添加图片数据（二选一）
    if (binary_data_base64) {
      // 确保base64数据是数组格式，并清理每个元素
      const base64Array = Array.isArray(binary_data_base64) ? binary_data_base64 : [binary_data_base64]
      
      // 清理和验证每个base64字符串
      requestBody.binary_data_base64 = base64Array.map((base64: string, index: number) => {
        if (typeof base64 !== 'string') {
          throw new Error(`第${index + 1}张图片的base64数据格式错误`)
        }
        
        // 移除所有空白字符（包括换行符、空格等）
        const cleaned = base64.replace(/\s/g, '')
        
        // 验证base64格式（只包含base64字符）
        if (!/^[A-Za-z0-9+/=]+$/.test(cleaned)) {
          throw new Error(`第${index + 1}张图片的base64数据包含无效字符`)
        }
        
        // 验证base64长度（至少应该有一些数据）
        if (cleaned.length < 100) {
          throw new Error(`第${index + 1}张图片的base64数据太短，可能无效`)
        }
        
        // 尝试将base64转换为Buffer验证是否为有效的图片数据
        try {
          const imageBuffer = Buffer.from(cleaned, 'base64')
          
          // 验证图片文件头（magic numbers）
          // JPEG: FF D8 FF
          // PNG: 89 50 4E 47
          const isJPEG = imageBuffer[0] === 0xFF && imageBuffer[1] === 0xD8 && imageBuffer[2] === 0xFF
          const isPNG = imageBuffer[0] === 0x89 && imageBuffer[1] === 0x50 && imageBuffer[2] === 0x4E && imageBuffer[3] === 0x47
          
          if (!isJPEG && !isPNG) {
            throw new Error(`第${index + 1}张图片格式无效，仅支持JPEG和PNG格式`)
          }
          
          // 验证图片大小（最大4.7MB）
          if (imageBuffer.length > 4.7 * 1024 * 1024) {
            throw new Error(`第${index + 1}张图片大小超过4.7MB限制`)
          }
          
          // 验证图片尺寸（最大4096x4096，但这里我们只验证文件大小）
          // 实际尺寸验证需要在图片解码后进行，这里先跳过
          
        } catch (error: any) {
          if (error.message.includes('第')) {
            throw error
          }
          throw new Error(`第${index + 1}张图片数据无效: ${error.message}`)
        }
        
        return cleaned
      })
      
      // 验证至少有一张图片
      if (requestBody.binary_data_base64.length === 0) {
        return NextResponse.json(
          { error: '图片数据不能为空' },
          { status: 400 }
        )
      }
    } else if (image_urls) {
      requestBody.image_urls = Array.isArray(image_urls) ? image_urls : [image_urls]
    }

    if (width !== undefined) requestBody.width = width
    if (height !== undefined) requestBody.height = height

    const payload = JSON.stringify(requestBody)
    const uri = "/"
    const query = `Action=${action}&Version=${version}`

    const now = new Date()
    const timestamp = now.toISOString().replace(/[:\-]|\.\d{3}/g, '')

    const headers: Record<string, string> = {
      'content-type': 'application/json',
      'host': 'visual.volcengineapi.com',
      'x-date': timestamp
    }

    const authorization = generateAuthHeader('POST', uri, query, headers, payload)

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': authorization,
        'X-Date': timestamp,
        'Host': 'visual.volcengineapi.com'
      },
      body: payload
    })

    const data = await response.json()

    if (data.code !== 10000) {
      return NextResponse.json(
        { error: data.message || `API错误: ${data.code}` },
        { status: response.status }
      )
    }

    return NextResponse.json({ task_id: data.data.task_id })
  } catch (error: any) {
    console.error('提交任务失败:', error)
    return NextResponse.json(
      { error: error.message || '提交任务失败' },
      { status: 500 }
    )
  }
}


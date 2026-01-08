import { NextRequest, NextResponse } from 'next/server'
import crypto from 'crypto'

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
    const { task_id, return_url } = body

    if (!task_id) {
      return NextResponse.json(
        { error: '任务ID不能为空' },
        { status: 400 }
      )
    }

    const action = "CVSync2AsyncGetResult"
    const version = "2022-08-31"
    const url = `${API_ENDPOINT}?Action=${action}&Version=${version}`

    const reqJson: any = {}
    if (return_url !== undefined) {
      reqJson.return_url = return_url
    }

    const requestBody: any = {
      req_key: "jimeng_t2i_v30",
      task_id: task_id
    }

    if (Object.keys(reqJson).length > 0) {
      requestBody.req_json = JSON.stringify(reqJson)
    }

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

    return NextResponse.json({
      status: data.data.status,
      binary_data_base64: data.data.binary_data_base64,
      image_urls: data.data.image_urls
    })
  } catch (error: any) {
    console.error('查询任务失败:', error)
    return NextResponse.json(
      { error: error.message || '查询任务失败' },
      { status: 500 }
    )
  }
}


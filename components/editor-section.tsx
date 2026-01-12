"use client"

import type React from "react"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Textarea } from "@/components/ui/textarea"
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs"
import { Wand2, Loader2, Upload, Image as ImageIcon } from "lucide-react"
import { useToast } from "@/hooks/use-toast"

export function EditorSection() {
  const [activeTab, setActiveTab] = useState<"text-to-image" | "image-to-image">("text-to-image")
  const [prompt, setPrompt] = useState("")
  const [uploadedImage, setUploadedImage] = useState<string | null>(null)
  const [uploadedImageBase64, setUploadedImageBase64] = useState<string | null>(null)
  const [generatedImages, setGeneratedImages] = useState<string[]>([])
  const [isGenerating, setIsGenerating] = useState(false)
  const [generationStatus, setGenerationStatus] = useState<string>("")
  const { toast } = useToast()

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) {
      // 检查文件大小（最大4.7MB）
      if (file.size > 4.7 * 1024 * 1024) {
        toast({
          title: "文件过大",
          description: "图片大小不能超过4.7MB",
          variant: "destructive"
        })
        return
      }

      // 检查文件类型
      const validTypes = ['image/jpeg', 'image/jpg', 'image/png']
      if (!validTypes.includes(file.type)) {
        toast({
          title: "文件格式不支持",
          description: "仅支持JPEG和PNG格式",
          variant: "destructive"
        })
        return
      }

      // 检查文件扩展名
      const fileName = file.name.toLowerCase()
      const validExtensions = ['.jpg', '.jpeg', '.png']
      const hasValidExtension = validExtensions.some(ext => fileName.endsWith(ext))
      if (!hasValidExtension) {
        toast({
          title: "文件格式不支持",
          description: "文件扩展名必须是.jpg、.jpeg或.png",
          variant: "destructive"
        })
        return
      }

      const reader = new FileReader()
      reader.onload = (e) => {
        const result = e.target?.result as string
        
        // 首先验证data URL格式
        if (!result || !result.startsWith('data:image/')) {
          toast({
            title: "图片处理失败",
            description: "无法读取图片数据",
            variant: "destructive"
          })
          return
        }
        
        // 验证图片是否可以正常加载
        const img = new Image()
        img.onload = () => {
          // 检查图片尺寸（长边与短边比例在3以内）
          const ratio = Math.max(img.width, img.height) / Math.min(img.width, img.height)
          if (ratio > 3) {
            toast({
              title: "图片比例不符合要求",
              description: "图片长边与短边比例必须在3以内",
              variant: "destructive"
            })
            return
          }
          
          // 检查图片尺寸（最大4096x4096）
          if (img.width > 4096 || img.height > 4096) {
            toast({
              title: "图片尺寸过大",
              description: "图片分辨率最大为4096x4096",
              variant: "destructive"
            })
            return
          }
          
          setUploadedImage(result)
          // 提取base64数据（去掉data:image/...;base64,前缀）
          // 使用更可靠的方式提取base64数据
          const base64Match = result.match(/^data:image\/(jpeg|jpg|png);base64,(.+)$/i)
          if (base64Match && base64Match[2]) {
            // 清理base64数据，移除可能的换行符和空白字符
            const cleanBase64 = base64Match[2].replace(/\s/g, '')
            // 验证base64格式和长度
            if (/^[A-Za-z0-9+/=]+$/.test(cleanBase64) && cleanBase64.length > 100) {
              setUploadedImageBase64(cleanBase64)
            } else {
              toast({
                title: "图片处理失败",
                description: "无法提取有效的图片数据",
                variant: "destructive"
              })
            }
          } else {
            toast({
              title: "图片处理失败",
              description: "无法解析图片数据，请确保是JPEG或PNG格式",
              variant: "destructive"
            })
          }
        }
        img.onerror = () => {
          toast({
            title: "图片格式无效",
            description: "请上传有效的JPEG或PNG图片",
            variant: "destructive"
          })
        }
        img.src = result
      }
      reader.onerror = () => {
        toast({
          title: "图片读取失败",
          description: "请重试上传图片",
          variant: "destructive"
        })
      }
      reader.readAsDataURL(file)
    }
  }

  const handleGenerate = async () => {
    if (!prompt.trim()) {
      toast({
        title: "提示词不能为空",
        description: "请输入生成图片的提示词",
        variant: "destructive"
      })
      return
    }

    // 图生图需要上传图片
    if (activeTab === "image-to-image" && !uploadedImageBase64) {
      toast({
        title: "请上传图片",
        description: "图生图功能需要上传一张图片",
        variant: "destructive"
      })
      return
    }

    setIsGenerating(true)
    setGenerationStatus("提交任务中...")
    setGeneratedImages([])

    try {
      // 根据标签页选择不同的API
      const apiEndpoint = activeTab === "text-to-image" 
        ? '/api/generate-image/submit'
        : '/api/edit-image/submit'

      const requestBody: any = {
        prompt: prompt,
        seed: -1
      }

      if (activeTab === "text-to-image") {
        requestBody.use_pre_llm = true
      } else {
        requestBody.binary_data_base64 = [uploadedImageBase64]
        requestBody.scale = 0.5
      }

      // 提交任务
      const submitResponse = await fetch(apiEndpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(requestBody)
      })

      if (!submitResponse.ok) {
        const errorData = await submitResponse.json()
        throw new Error(errorData.error || '提交任务失败')
      }

      const { task_id } = await submitResponse.json()
      setGenerationStatus("任务已提交，正在生成中...")

      // 轮询查询结果
      let attempts = 0
      const maxAttempts = 60
      const interval = 2000

      while (attempts < maxAttempts) {
        // 如果不是第一次查询，等待一段时间
        if (attempts > 0) {
          await new Promise(resolve => setTimeout(resolve, interval))
        }

        // 根据标签页选择不同的查询API
        const queryEndpoint = activeTab === "text-to-image"
          ? '/api/generate-image/query'
          : '/api/edit-image/query'

        const queryResponse = await fetch(queryEndpoint, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            task_id: task_id,
            return_url: true
          })
        })

        if (!queryResponse.ok) {
          const errorData = await queryResponse.json()
          throw new Error(errorData.error || '查询任务失败')
        }

        const result = await queryResponse.json()

        if (result.status === "in_queue") {
          setGenerationStatus("任务排队中...")
        } else if (result.status === "generating") {
          setGenerationStatus("正在生成图片，请稍候...")
        } else if (result.status === "done") {
          setGenerationStatus("生成完成！")
          
          // 显示生成的图片
          if (result.image_urls && result.image_urls.length > 0) {
            setGeneratedImages(result.image_urls)
            toast({
              title: "生成成功！",
              description: `已生成 ${result.image_urls.length} 张图片`,
            })
          } else if (result.binary_data_base64 && result.binary_data_base64.length > 0) {
            // 如果有base64数据，转换为URL
            const imageUrls = result.binary_data_base64.map((base64: string) => `data:image/jpeg;base64,${base64}`)
            setGeneratedImages(imageUrls)
            toast({
              title: "生成成功！",
              description: `已生成 ${imageUrls.length} 张图片`,
            })
          } else {
            throw new Error("未获取到生成的图片")
          }
          break
        } else if (result.status === "not_found" || result.status === "expired") {
          throw new Error(`任务${result.status === "not_found" ? "未找到" : "已过期"}`)
        }

        attempts++
      }

      if (attempts >= maxAttempts) {
        throw new Error('任务超时，请稍后重试')
      }
    } catch (error: any) {
      console.error("生成图片失败:", error)
      toast({
        title: "生成失败",
        description: error.message || "生成图片时发生错误，请稍后重试",
        variant: "destructive"
      })
      setGenerationStatus("")
    } finally {
      setIsGenerating(false)
    }
  }

  return (
    <section id="generator" className="py-20 bg-muted/30">
      <div className="container mx-auto px-4">
        <div className="max-w-6xl mx-auto">
          {/* Section Header */}
          <div className="text-center mb-12">
            <h2 className="text-3xl md:text-4xl font-bold mb-4">Get Started</h2>
            <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
              Try The AI Editor - Experience the power of Nano Banana's natural language image editing
            </p>
          </div>

          <div className="grid lg:grid-cols-2 gap-8">
            {/* Left Side - Input */}
            <Card className="p-6">
              <Tabs value={activeTab} onValueChange={(value) => {
                setActiveTab(value as "text-to-image" | "image-to-image")
                // 切换标签页时清空上传的图片
                if (value === "text-to-image") {
                  setUploadedImage(null)
                  setUploadedImageBase64(null)
                }
              }}>
                <TabsList className="grid w-full grid-cols-2 mb-6">
                  <TabsTrigger value="text-to-image">
                    <Wand2 className="w-4 h-4 mr-2" />
                    文生图
                  </TabsTrigger>
                  <TabsTrigger value="image-to-image">
                    <ImageIcon className="w-4 h-4 mr-2" />
                    图生图
                  </TabsTrigger>
                </TabsList>

                <TabsContent value="text-to-image" className="mt-0">
                  <h3 className="text-xl font-semibold mb-6 flex items-center gap-2">
                    <Wand2 className="w-5 h-5 text-primary" />
                    文生图引擎
                  </h3>

                  {/* Prompt Input */}
                  <div className="mb-6">
                    <label className="block text-sm font-medium mb-2">提示词 (Prompt)</label>
                    <Textarea
                      placeholder="输入您想要生成的图片描述，例如：千军万马、美丽的风景、未来城市等..."
                      value={prompt}
                      onChange={(e) => setPrompt(e.target.value)}
                      className="min-h-32 resize-none"
                      disabled={isGenerating}
                    />
                    <p className="text-xs text-muted-foreground mt-2">
                      建议长度不超过120字符，最长不超过800字符
                    </p>
                  </div>
                </TabsContent>

                <TabsContent value="image-to-image" className="mt-0">
                  <h3 className="text-xl font-semibold mb-6 flex items-center gap-2">
                    <ImageIcon className="w-5 h-5 text-primary" />
                    图生图引擎
                  </h3>

                  {/* Image Upload */}
                  <div className="mb-6">
                    <label className="block text-sm font-medium mb-2">上传图片</label>
                    <div className="border-2 border-dashed border-border rounded-lg p-8 text-center hover:border-primary transition-colors cursor-pointer">
                      <input
                        type="file"
                        accept="image/jpeg,image/jpg,image/png"
                        onChange={handleImageUpload}
                        className="hidden"
                        id="image-upload"
                        disabled={isGenerating}
                      />
                      <label htmlFor="image-upload" className="cursor-pointer">
                        {uploadedImage ? (
                          <div className="space-y-2">
                            <img
                              src={uploadedImage}
                              alt="Uploaded"
                              className="max-h-48 mx-auto rounded-lg"
                            />
                            <p className="text-xs text-muted-foreground">点击重新上传</p>
                          </div>
                        ) : (
                          <div className="flex flex-col items-center gap-3">
                            <Upload className="w-12 h-12 text-muted-foreground" />
                            <p className="text-sm text-muted-foreground">点击上传或拖拽图片</p>
                            <p className="text-xs text-muted-foreground">支持JPEG、PNG，最大4.7MB</p>
                          </div>
                        )}
                      </label>
                    </div>
                  </div>

                  {/* Prompt Input */}
                  <div className="mb-6">
                    <label className="block text-sm font-medium mb-2">编辑指令 (Prompt)</label>
                    <Textarea
                      placeholder="输入编辑指令，例如：背景换成演唱会现场、把衣服改成粉色的、添加一道彩虹等..."
                      value={prompt}
                      onChange={(e) => setPrompt(e.target.value)}
                      className="min-h-32 resize-none"
                      disabled={isGenerating}
                    />
                    <p className="text-xs text-muted-foreground mt-2">
                      建议长度不超过120字符，最长不超过800字符。使用自然语言描述编辑需求。
                    </p>
                  </div>
                </TabsContent>
              </Tabs>

              {/* Generate Button */}
              <Button
                className="w-full bg-primary text-primary-foreground hover:bg-primary/90"
                size="lg"
                disabled={!prompt.trim() || isGenerating || (activeTab === "image-to-image" && !uploadedImageBase64)}
                onClick={handleGenerate}
              >
                {isGenerating ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    {generationStatus || "生成中..."}
                  </>
                ) : (
                  "Generate Now"
                )}
              </Button>

              <p className="text-xs text-center text-muted-foreground mt-4">
                Want more powerful image generation features?{" "}
                <a href="#" className="text-primary hover:underline">
                  Visit Full Generator →
                </a>
              </p>
            </Card>

            {/* Right Side - Output */}
            <Card className="p-6 bg-muted/50">
              <h3 className="text-xl font-semibold mb-6">生成结果</h3>

              {isGenerating && (
                <div className="flex flex-col items-center justify-center h-[400px] text-center">
                  <Loader2 className="w-12 h-12 animate-spin text-primary mb-4" />
                  <h4 className="text-lg font-medium mb-2">{generationStatus || "正在生成..."}</h4>
                  <p className="text-sm text-muted-foreground max-w-sm">
                    请稍候，AI正在为您创作精美的图片
                  </p>
                </div>
              )}

              {!isGenerating && generatedImages.length === 0 && (
                <div className="flex flex-col items-center justify-center h-[400px] text-center">
                  <div className="text-6xl mb-4">🎨</div>
                  <h4 className="text-lg font-medium mb-2">准备生成图片</h4>
                  <p className="text-sm text-muted-foreground max-w-sm">
                    输入提示词，点击"Generate Now"按钮开始生成图片
                  </p>
                </div>
              )}

              {!isGenerating && generatedImages.length > 0 && (
                <div className="space-y-4">
                  {generatedImages.map((imageUrl, index) => (
                    <div key={index} className="relative group">
                      <img
                        src={imageUrl}
                        alt={`生成的图片 ${index + 1}`}
                        className="w-full rounded-lg border border-border"
                      />
                      <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity">
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => {
                            const link = document.createElement('a')
                            link.href = imageUrl
                            link.download = `generated-image-${index + 1}.jpg`
                            link.click()
                          }}
                        >
                          下载
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>
        </div>
      </div>
    </section>
  )
}

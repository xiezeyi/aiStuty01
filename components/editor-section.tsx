"use client"

import type React from "react"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Textarea } from "@/components/ui/textarea"
import { Wand2, Loader2 } from "lucide-react"
import { useToast } from "@/hooks/use-toast"

export function EditorSection() {
  const [prompt, setPrompt] = useState("")
  const [generatedImages, setGeneratedImages] = useState<string[]>([])
  const [isGenerating, setIsGenerating] = useState(false)
  const [generationStatus, setGenerationStatus] = useState<string>("")
  const { toast } = useToast()

  const handleGenerate = async () => {
    if (!prompt.trim()) {
      toast({
        title: "提示词不能为空",
        description: "请输入生成图片的提示词",
        variant: "destructive"
      })
      return
    }

    setIsGenerating(true)
    setGenerationStatus("提交任务中...")
    setGeneratedImages([])

    try {
      // 提交任务
      const submitResponse = await fetch('/api/generate-image/submit', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          prompt: prompt,
          use_pre_llm: true,
          seed: -1
        })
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

        const queryResponse = await fetch('/api/generate-image/query', {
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
            {/* Left Side - Prompt Input */}
            <Card className="p-6">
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

              {/* Generate Button */}
              <Button
                className="w-full bg-primary text-primary-foreground hover:bg-primary/90"
                size="lg"
                disabled={!prompt.trim() || isGenerating}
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

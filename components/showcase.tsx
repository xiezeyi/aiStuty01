import { Card } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"

const showcaseItems = [
  {
    image: "/majestic-mountain-sunset.png",
    badge: "Nano Banana Speed",
    title: "Ultra-Fast Mountain Generation",
    description: "Created in 0.8 seconds with Nano Banana's optimized neural engine",
  },
  {
    image: "/beautiful-garden-with-colorful-flowers.jpg",
    badge: "Nano Banana Speed",
    title: "Instant Garden Creation",
    description: "Complex scene rendered in milliseconds using Nano Banana technology",
  },
  {
    image: "/peaceful-beach-at-golden-hour.jpg",
    badge: "Nano Banana Speed",
    title: "Real-time Beach Synthesis",
    description: "Nano Banana delivers photorealistic results at lightning speed",
  },
  {
    image: "/aurora-borealis-northern-lights.jpg",
    badge: "Nano Banana Speed",
    title: "Rapid Aurora Generation",
    description: "Advanced effects processed instantly with Nano Banana AI",
  },
]

export function Showcase() {
  return (
    <section id="showcase" className="py-20 bg-muted/30">
      <div className="container mx-auto px-4">
        <div className="max-w-6xl mx-auto">
          {/* Section Header */}
          <div className="text-center mb-16">
            <h2 className="text-3xl md:text-4xl font-bold mb-4">Showcase</h2>
            <p className="text-lg text-muted-foreground">
              Lightning-Fast AI Creations - See what Nano Banana generates in milliseconds
            </p>
          </div>

          {/* Showcase Grid */}
          <div className="grid md:grid-cols-2 gap-8 mb-12">
            {showcaseItems.map((item, index) => (
              <Card key={index} className="overflow-hidden group">
                <div className="relative aspect-video overflow-hidden bg-muted">
                  <img
                    src={item.image || "/placeholder.svg"}
                    alt={item.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                </div>
                <div className="p-6">
                  <Badge className="mb-3 bg-primary/10 text-primary border-0">{item.badge}</Badge>
                  <h3 className="text-xl font-semibold mb-2">{item.title}</h3>
                  <p className="text-sm text-muted-foreground">{item.description}</p>
                </div>
              </Card>
            ))}
          </div>

          {/* CTA */}
          <div className="text-center">
            <p className="text-lg mb-4">Experience the power of Nano Banana yourself</p>
            <Button size="lg" className="bg-primary text-primary-foreground hover:bg-primary/90">
              Try Nano Banana Generator
            </Button>
          </div>
        </div>
      </div>
    </section>
  )
}

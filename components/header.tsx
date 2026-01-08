"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Menu, X } from "lucide-react"

export function Header() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  return (
    <header className="sticky top-0 z-50 bg-background/80 backdrop-blur-lg border-b border-border">
      <div className="container mx-auto px-4">
        <div className="flex items-center justify-between h-16">
          {/* Logo */}
          <div className="flex items-center gap-2">
            <span className="text-3xl">🍌</span>
            <span className="font-bold text-xl">Nano Banana</span>
          </div>

          {/* Desktop Navigation */}
          <nav className="hidden md:flex items-center gap-8">
            <a href="#generator" className="text-sm hover:text-primary transition-colors">
              Editor
            </a>
            <a href="#showcase" className="text-sm hover:text-primary transition-colors">
              Examples
            </a>
            <a href="#features" className="text-sm hover:text-primary transition-colors">
              Features
            </a>
            <a href="#faq" className="text-sm hover:text-primary transition-colors">
              FAQ
            </a>
          </nav>

          {/* CTA Button */}
          <div className="hidden md:block">
            <Button className="bg-primary text-primary-foreground hover:bg-primary/90">Try Now</Button>
          </div>

          {/* Mobile Menu Button */}
          <button className="md:hidden" onClick={() => setMobileMenuOpen(!mobileMenuOpen)} aria-label="Toggle menu">
            {mobileMenuOpen ? <X size={24} /> : <Menu size={24} />}
          </button>
        </div>

        {/* Mobile Menu */}
        {mobileMenuOpen && (
          <div className="md:hidden py-4 border-t border-border">
            <nav className="flex flex-col gap-4">
              <a href="#generator" className="text-sm hover:text-primary transition-colors">
                Editor
              </a>
              <a href="#showcase" className="text-sm hover:text-primary transition-colors">
                Examples
              </a>
              <a href="#features" className="text-sm hover:text-primary transition-colors">
                Features
              </a>
              <a href="#faq" className="text-sm hover:text-primary transition-colors">
                FAQ
              </a>
              <Button className="bg-primary text-primary-foreground hover:bg-primary/90 w-full">Try Now</Button>
            </nav>
          </div>
        )}
      </div>
    </header>
  )
}

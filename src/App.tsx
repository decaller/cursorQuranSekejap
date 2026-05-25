import { useState, useEffect, useMemo, useRef } from "react"
import { WORDS } from "./data/words"
import type { WordRect } from "./data/words"

export function App() {
  const [activeLine, setActiveLine] = useState<number>(1)
  const [activeWordIndex, setActiveWordIndex] = useState<number>(0)
  const [pressedKey, setPressedKey] = useState<string | null>(null)
  const [highlightColor, setHighlightColor] = useState<string>("rgba(245, 158, 11, 0.25)") // amber-500 with opacity
  const [borderColor, setBorderColor] = useState<string>("#f59e0b") // amber-500
  const [glowEffect, setGlowEffect] = useState<boolean>(true)
  const [isSidebarOpen, setIsSidebarOpen] = useState<boolean>(true)
  const containerRef = useRef<HTMLDivElement>(null)
  
  // Dimensions of the original image
  const imgWidth = 2546
  const imgHeight = 3505

  // Group words by line and sort Right-to-Left (by X descending)
  const wordsByLine = useMemo(() => {
    const grouped: { [key: number]: WordRect[] } = {}
    
    // Initialize all 15 lines
    for (let i = 1; i <= 15; i++) {
      grouped[i] = []
    }
    
    WORDS.forEach(w => {
      grouped[w.line_no].push(w)
    })
    
    // Sort RTL
    Object.keys(grouped).forEach(line => {
      grouped[Number(line)].sort((a, b) => b.x - a.x)
    })
    
    return grouped;
  }, [])

  // Active word object
  const activeWord = useMemo(() => {
    const lineWords = wordsByLine[activeLine]
    if (lineWords && lineWords.length > 0) {
      return lineWords[Math.min(activeWordIndex, lineWords.length - 1)]
    }
    return null
  }, [activeLine, activeWordIndex, wordsByLine])

  // Center scroll helper to auto-center the active word in the viewport
  useEffect(() => {
    if (activeWord && containerRef.current) {
      const container = containerRef.current
      const imgElement = container.querySelector("img")
      if (imgElement) {
        // Calculate scaling factor between actual displayed width and original 2546px width
        const scale = imgElement.clientWidth / imgWidth
        
        // Target vertical center
        const targetY = (activeWord.y + activeWord.h / 2) * scale
        const containerHeight = container.clientHeight
        
        // Scroll smoothly to keep the active word centered vertically
        container.scrollTo({
          top: targetY - containerHeight / 2,
          behavior: "smooth"
        })
      }
    }
  }, [activeWord])

  // Keyboard navigation logic
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const keys = ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"]
      if (!keys.includes(e.key)) return
      
      e.preventDefault()
      setPressedKey(e.key)
      
      const lineWords = wordsByLine[activeLine]
      if (!lineWords || lineWords.length === 0) return
      
      const currentWord = lineWords[Math.min(activeWordIndex, lineWords.length - 1)]
      if (!currentWord) return
      
      const currentCenterX = currentWord.x + currentWord.w / 2

      if (e.key === "ArrowLeft") {
        // Move Left = Forward in Arabic RTL reading
        if (activeWordIndex < lineWords.length - 1) {
          setActiveWordIndex(prev => prev + 1)
        } else if (activeLine < 15) {
          // Wrap to next line, start from the rightmost word (index 0)
          setActiveLine(prev => prev + 1)
          setActiveWordIndex(0)
        }
      } else if (e.key === "ArrowRight") {
        // Move Right = Backward in Arabic RTL reading
        if (activeWordIndex > 0) {
          setActiveWordIndex(prev => prev - 1)
        } else if (activeLine > 1) {
          // Wrap to previous line, go to the leftmost word (last index)
          const prevLine = activeLine - 1
          setActiveLine(prevLine)
          setActiveWordIndex(wordsByLine[prevLine].length - 1)
        }
      } else if (e.key === "ArrowDown") {
        // Move Down = Next line, closest horizontal word
        if (activeLine < 15) {
          const nextLine = activeLine + 1
          const nextWords = wordsByLine[nextLine]
          if (nextWords && nextWords.length > 0) {
            let closestIdx = 0
            let minDistance = Infinity
            nextWords.forEach((w, idx) => {
              const wordCenterX = w.x + w.w / 2
              const dist = Math.abs(currentCenterX - wordCenterX)
              if (dist < minDistance) {
                minDistance = dist
                closestIdx = idx
              }
            })
            setActiveLine(nextLine)
            setActiveWordIndex(closestIdx)
          }
        }
      } else if (e.key === "ArrowUp") {
        // Move Up = Previous line, closest horizontal word
        if (activeLine > 1) {
          const prevLine = activeLine - 1
          const prevWords = wordsByLine[prevLine]
          if (prevWords && prevWords.length > 0) {
            let closestIdx = 0
            let minDistance = Infinity
            prevWords.forEach((w, idx) => {
              const wordCenterX = w.x + w.w / 2
              const dist = Math.abs(currentCenterX - wordCenterX)
              if (dist < minDistance) {
                minDistance = dist
                closestIdx = idx
              }
            })
            setActiveLine(prevLine)
            setActiveWordIndex(closestIdx)
          }
        }
      }
    }

    const handleKeyUp = () => {
      setPressedKey(null)
    }

    window.addEventListener("keydown", handleKeyDown)
    window.addEventListener("keyup", handleKeyUp)
    
    return () => {
      window.removeEventListener("keydown", handleKeyDown)
      window.removeEventListener("keyup", handleKeyUp)
    }
  }, [activeLine, activeWordIndex, wordsByLine])

  // Direct word click handler
  const handleWordClick = (w: WordRect) => {
    setActiveLine(w.line_no)
    // Find index in wordsByLine
    const idx = wordsByLine[w.line_no].findIndex(item => item.x === w.x && item.y === w.y)
    if (idx !== -1) {
      setActiveWordIndex(idx)
    }
  }

  // Pre-selected color theme options
  const themes = [
    { label: "Quranic Gold", border: "#f59e0b", highlight: "rgba(245, 158, 11, 0.25)" },
    { label: "Emerald Green", border: "#10b981", highlight: "rgba(16, 185, 129, 0.25)" },
    { label: "Royal Blue", border: "#3b82f6", highlight: "rgba(59, 130, 246, 0.25)" },
    { label: "Crimson Red", border: "#ef4444", highlight: "rgba(239, 68, 68, 0.25)" }
  ]

  return (
    <div className="flex flex-col lg:flex-row min-h-screen bg-slate-950 text-slate-100 font-sans antialiased overflow-hidden">
      
      {/* Sidebar Control Panel */}
      <div 
        className={`relative bg-slate-900 flex flex-col justify-between shrink-0 shadow-2xl z-20 overflow-y-auto transition-all duration-300 ease-in-out ${
          isSidebarOpen 
            ? "w-full lg:w-[420px] p-6 border-b lg:border-b-0 lg:border-r border-slate-800" 
            : "w-0 p-0 border-0 overflow-hidden"
        }`}
      >
        {/* Floating Close Button (Sticks out of the sidebar right edge on desktop) */}
        {isSidebarOpen && (
          <button 
            onClick={() => setIsSidebarOpen(false)}
            className="absolute top-6 right-4 w-8 h-8 rounded-full bg-slate-950 border border-slate-800 flex items-center justify-center text-slate-400 hover:text-amber-500 hover:border-amber-500 shadow-lg cursor-pointer transition-all duration-200 z-50 group"
            title="Hide Sidebar"
          >
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4 group-hover:scale-110 transition-transform">
              <path d="m15 18-6-6 6-6" />
            </svg>
          </button>
        )}

        <div className="space-y-6">
          
          {/* App Header */}
          <div className="space-y-1.5">
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 text-xs font-semibold uppercase bg-emerald-950 border border-emerald-500/30 text-emerald-400 rounded-full">
                Page 3 Reader
              </span>
              <span className="text-xs text-amber-500 font-medium">Surah Al-Baqarah (v. 6-16)</span>
            </div>
            <h1 className="text-3xl font-extrabold tracking-tight text-white font-heading">
              Quran Word Cursor
            </h1>
            <p className="text-sm text-slate-400">
              Navigate the holy verses word-by-word with extreme calligraphic precision.
            </p>
          </div>

          <div className="h-px bg-gradient-to-r from-transparent via-slate-700 to-transparent my-4" />

          {/* Controller HUD Card */}
          <div className="bg-slate-950/50 border border-slate-800 rounded-2xl p-5 space-y-4 shadow-inner">
            <h3 className="text-sm font-semibold text-slate-400 uppercase tracking-wider">
              Active Selection
            </h3>
            
            <div className="grid grid-cols-2 gap-4">
              <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-3 text-center">
                <span className="text-xs text-slate-500 block mb-1">Line Number</span>
                <span className="text-2xl font-bold text-emerald-400">{activeLine} / 15</span>
              </div>
              
              <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-3 text-center">
                <span className="text-xs text-slate-500 block mb-1">Word Index (RTL)</span>
                <span className="text-2xl font-bold text-amber-400">
                  {activeWord ? activeWord.word_no : 0} / {wordsByLine[activeLine]?.length || 0}
                </span>
              </div>
            </div>

            {/* Word Details */}
            {activeWord && (
              <div className="space-y-2 pt-2 border-t border-slate-800/60 text-xs">
                <div className="flex justify-between text-slate-400">
                  <span>Bounding Box (x, y):</span>
                  <span className="font-mono text-slate-200">({activeWord.x}, {activeWord.y})</span>
                </div>
                <div className="flex justify-between text-slate-400">
                  <span>Dimensions (w x h):</span>
                  <span className="font-mono text-slate-200">{activeWord.w}px × {activeWord.h}px</span>
                </div>
              </div>
            )}
          </div>

          {/* Keyboard Controls Instructions */}
          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-slate-400 uppercase tracking-wider">
              Keyboard Navigation
            </h3>
            
            <div className="grid grid-cols-3 gap-2">
              <div className="col-span-3 flex justify-center">
                <div className={`px-4 py-2 bg-slate-950 border rounded-xl flex flex-col items-center justify-center transition-all w-16 h-12 shadow-md ${pressedKey === "ArrowUp" ? "border-amber-500 bg-slate-900 shadow-[0_0_12px_rgba(245,158,11,0.2)] text-amber-400 scale-95" : "border-slate-800 text-slate-400"}`}>
                  <span className="text-lg font-bold">↑</span>
                  <span className="text-[9px] uppercase tracking-wide">Up</span>
                </div>
              </div>
              
              <div className="flex justify-end">
                <div className={`px-4 py-2 bg-slate-950 border rounded-xl flex flex-col items-center justify-center transition-all w-16 h-12 shadow-md ${pressedKey === "ArrowRight" ? "border-amber-500 bg-slate-900 shadow-[0_0_12px_rgba(245,158,11,0.2)] text-amber-400 scale-95" : "border-slate-800 text-slate-400"}`}>
                  <span className="text-lg font-bold">→</span>
                  <span className="text-[9px] uppercase tracking-wide">Prev</span>
                </div>
              </div>
              
              <div className="flex justify-center">
                <div className={`px-4 py-2 bg-slate-950 border rounded-xl flex flex-col items-center justify-center transition-all w-16 h-12 shadow-md ${pressedKey === "ArrowDown" ? "border-amber-500 bg-slate-900 shadow-[0_0_12px_rgba(245,158,11,0.2)] text-amber-400 scale-95" : "border-slate-800 text-slate-400"}`}>
                  <span className="text-lg font-bold">↓</span>
                  <span className="text-[9px] uppercase tracking-wide">Down</span>
                </div>
              </div>
              
              <div className="flex justify-start">
                <div className={`px-4 py-2 bg-slate-950 border rounded-xl flex flex-col items-center justify-center transition-all w-16 h-12 shadow-md ${pressedKey === "ArrowLeft" ? "border-amber-500 bg-slate-900 shadow-[0_0_12px_rgba(245,158,11,0.2)] text-amber-400 scale-95" : "border-slate-800 text-slate-400"}`}>
                  <span className="text-lg font-bold">←</span>
                  <span className="text-[9px] uppercase tracking-wide">Next</span>
                </div>
              </div>
            </div>
            
            <p className="text-center text-[11px] text-slate-500 italic pt-1">
              * Left moves to next word (RTL reading order). Right moves backward. Click directly on words to focus.
            </p>
          </div>

          {/* Aesthetics Settings */}
          <div className="space-y-3 pt-2">
            <h3 className="text-sm font-semibold text-slate-400 uppercase tracking-wider">
              Aesthetics & Theme
            </h3>
            
            <div className="space-y-4">
              <div className="flex gap-2 justify-between">
                {themes.map((t, idx) => (
                  <button
                    key={idx}
                    onClick={() => {
                      setBorderColor(t.border)
                      setHighlightColor(t.highlight)
                    }}
                    style={{ borderColor: t.border }}
                    className={`flex-1 text-[10px] py-2 px-1 border rounded-lg hover:bg-slate-800 transition-all font-medium ${borderColor === t.border ? "bg-slate-800/80 font-bold" : "bg-slate-950/40 opacity-70"}`}
                  >
                    {t.label.split(" ")[1]}
                  </button>
                ))}
              </div>

              <div className="flex items-center justify-between text-xs text-slate-400 bg-slate-950/40 p-2.5 border border-slate-800/80 rounded-xl">
                <span>Glow Effect</span>
                <button
                  onClick={() => setGlowEffect(!glowEffect)}
                  className={`w-11 h-6 rounded-full transition-all relative ${glowEffect ? "bg-amber-500" : "bg-slate-800"}`}
                >
                  <div className={`w-4 h-4 rounded-full bg-white absolute top-1 transition-all ${glowEffect ? "left-6" : "left-1"}`} />
                </button>
              </div>
            </div>
          </div>

        </div>

        {/* Footer info */}
        <div className="text-center text-[10px] text-slate-600 space-y-1 pt-6 border-t border-slate-800/60 mt-6">
          <p>Alhamdulillah. Built for Quranic precision layout analysis.</p>
          <p>© 2026 Quran Word Cursor project.</p>
        </div>

      </div>

      {/* Main Page Viewer - Displaying ONLY the raw Quran Page */}
      <div 
        ref={containerRef}
        className="flex-1 bg-slate-950 overflow-y-auto relative flex justify-center p-4 lg:p-8 scrollbar-thin scrollbar-track-slate-950 scrollbar-thumb-slate-800"
      >
        {/* Floating Open Button (Visible only when sidebar is hidden) */}
        {!isSidebarOpen && (
          <button
            onClick={() => setIsSidebarOpen(true)}
            className="absolute top-6 left-6 w-12 h-12 rounded-full bg-slate-900 border border-slate-800 flex items-center justify-center text-slate-300 hover:text-amber-400 hover:border-amber-400/50 shadow-[0_0_20px_rgba(0,0,0,0.5)] cursor-pointer transition-all duration-200 z-50 group hover:scale-105"
            title="Show Controls Sidebar"
          >
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-6 h-6 group-hover:rotate-12 transition-transform">
              <rect width="18" height="18" x="3" y="3" rx="2" />
              <path d="M9 3v18" />
            </svg>
          </button>
        )}

        {/* Quran Page Container - Direct and clean */}
        <div className="w-full max-w-[760px] relative aspect-[2546/3505] shadow-[0_0_60px_rgba(0,0,0,0.85)] bg-white select-none rounded-xl overflow-hidden my-auto border border-slate-800/10">
          
          {/* The actual high-resolution Quran Page Image */}
          <img 
            src="./page3-1.png" 
            alt="Quran Page 3" 
            className="w-full h-full object-cover pointer-events-none"
          />
          
          {/* Responsive SVG Overlay for highlighting words */}
          <svg 
            viewBox={`0 0 ${imgWidth} ${imgHeight}`} 
            className="absolute inset-0 w-full h-full cursor-pointer z-10"
          >
            {/* Draw ALL words on the page as hoverable targets */}
            {WORDS.map((w, idx) => {
              const isActive = activeWord && activeWord.line_no === w.line_no && activeWord.word_no === w.word_no
              
              return (
                <g key={idx}>
                  {/* Hover and Click target rect */}
                  <rect
                    x={w.x}
                    y={w.y}
                    width={w.w}
                    height={w.h}
                    fill="transparent"
                    className="hover:fill-emerald-500/10 transition-all duration-100"
                    onClick={() => handleWordClick(w)}
                  />
                  
                  {/* Glow effect under active word */}
                  {isActive && glowEffect && (
                    <rect
                      x={w.x - 8}
                      y={w.y - 8}
                      width={w.w + 16}
                      height={w.h + 16}
                      fill="transparent"
                      stroke={borderColor}
                      strokeWidth={4}
                      rx={8}
                      className="opacity-40 blur-[4px]"
                    />
                  )}
                  
                  {/* Active highlight rectangle */}
                  <rect
                    x={w.x}
                    y={w.y}
                    width={w.w}
                    height={w.h}
                    fill={isActive ? highlightColor : "transparent"}
                    stroke={isActive ? borderColor : "transparent"}
                    strokeWidth={isActive ? 3.5 : 0}
                    rx={isActive ? 6 : 0}
                    className="transition-all duration-150 ease-out pointer-events-none"
                  />
                </g>
              )
            })}
          </svg>

        </div>
      </div>

    </div>
  )
}

export default App

import SwiftUI

/// Kito, the Learnrithm fox — the same drawing as the app's
/// src/components/mascot/Mascot.tsx (300x300 space, same paths and colours),
/// as one still pose. `happy` swaps the open eyes for smiling ones.
struct KitoView: View {
  var happy = false

  var body: some View {
    Canvas { ctx, size in
      let s = min(size.width, size.height) / 300
      ctx.translateBy(x: (size.width - 300 * s) / 2, y: (size.height - 300 * s) / 2)
      ctx.scaleBy(x: s, y: s)
      // Drawing calls are non-mutating; a copy shares the same canvas.
      let g = ctx

      func solid(_ d: String, _ color: Color, _ width: CGFloat = 0) {
        let p = svgPath(d)
        g.fill(p, with: .color(color))
        if width > 0 {
          g.stroke(p, with: .color(color), style: StrokeStyle(lineWidth: width, lineJoin: .round))
        }
      }
      func oval(_ cx: CGFloat, _ cy: CGFloat, _ rx: CGFloat, _ ry: CGFloat, _ color: Color) {
        g.fill(Path(ellipseIn: CGRect(x: cx - rx, y: cy - ry, width: rx * 2, height: ry * 2)), with: .color(color))
      }
      func line(_ d: String, _ color: Color, _ width: CGFloat) {
        g.stroke(svgPath(d), with: .color(color), style: StrokeStyle(lineWidth: width, lineCap: .round))
      }

      oval(150, 286, 82, 9, kitoInk.opacity(0.09))
      // Tail
      solid("M196 236 Q268 244 262 180 Q258 150 232 158 Q250 190 196 206 Z", kitoBlue, 10)
      solid("M262 182 Q260 152 234 158 Q246 170 244 186 Z", kitoCream, 8)
      // Body, feet, scarf
      solid("M104 272 Q92 196 150 192 Q208 196 196 272 Z", kitoBlue, 10)
      oval(150, 246, 30, 32, kitoCream)
      oval(120, 272, 24, 12, kitoBlueDark)
      oval(180, 272, 24, 12, kitoBlueDark)
      oval(120, 275, 12, 5, kitoCream)
      oval(180, 275, 12, 5, kitoCream)
      solid("M102 198 Q150 222 198 198 L200 214 Q150 240 100 214 Z", kitoGreen, 6)
      solid("M180 214 L192 250 L170 244 Z", kitoGreen, 6)
      // Ears
      solid("M70 96 L78 22 L138 64 Z", kitoBlue, 16)
      solid("M86 78 L88 44 L116 64 Z", kitoCream, 6)
      solid("M230 96 L222 22 L162 64 Z", kitoBlue, 16)
      solid("M214 78 L212 44 L184 64 Z", kitoCream, 6)
      // Head and muzzle
      solid("M150 52 Q250 52 252 128 Q250 196 150 204 Q50 196 48 128 Q50 52 150 52 Z", kitoBlue)
      solid("M48 132 Q70 150 104 140 Q128 132 150 150 Q172 132 196 140 Q230 150 252 132 Q248 196 150 204 Q52 196 48 132 Z", kitoCream)
      // Eyes
      for x in [CGFloat(112), CGFloat(188)] {
        if happy {
          line("M\(x - 14) 122 Q\(x) 103 \(x + 14) 122", kitoInk, 6)
        } else {
          oval(x, 118, 16.5, 20, .white)
          oval(x + 2, 120, 10, 12, kitoInk)
          oval(x + 5.5, 115, 3.8, 3.8, .white)
        }
      }
      // Nose, smile, blush
      solid("M138 150 Q150 144 162 150 Q158 162 150 164 Q142 162 138 150Z", kitoInk)
      line("M140 176 Q150 186 160 176", kitoInk, 4)
      oval(84, 156, 11, 7, Color(red: 1, green: 155 / 255, blue: 176 / 255).opacity(0.75))
      oval(216, 156, 11, 7, Color(red: 1, green: 155 / 255, blue: 176 / 255).opacity(0.75))
    }
    .aspectRatio(1, contentMode: .fit)
    .accessibilityLabel("Kito, your AI tutor")
  }
}

/// Minimal SVG path reader: absolute M, L, Q and Z only (all Kito needs).
func svgPath(_ d: String) -> Path {
  var path = Path()
  var spaced = ""
  for ch in d {
    if ch.isLetter {
      spaced += " \(ch) "
    } else if ch == "," {
      spaced += " "
    } else {
      spaced.append(ch)
    }
  }
  let tokens = spaced.split(separator: " ").map(String.init)
  var i = 0
  func number(_ at: Int) -> CGFloat {
    guard at < tokens.count, let v = Double(tokens[at]) else { return 0 }
    return CGFloat(v)
  }
  while i < tokens.count {
    switch tokens[i] {
    case "M":
      path.move(to: CGPoint(x: number(i + 1), y: number(i + 2)))
      i += 3
    case "L":
      path.addLine(to: CGPoint(x: number(i + 1), y: number(i + 2)))
      i += 3
    case "Q":
      path.addQuadCurve(
        to: CGPoint(x: number(i + 3), y: number(i + 4)),
        control: CGPoint(x: number(i + 1), y: number(i + 2))
      )
      i += 5
    case "Z", "z":
      path.closeSubpath()
      i += 1
    default:
      i += 1
    }
  }
  return path
}

const canvas = wx.createCanvas()
const screen = wx.getWindowInfo()
const width = screen.windowWidth
const height = screen.windowHeight
canvas.width = Math.round(width * screen.pixelRatio)
canvas.height = Math.round(height * screen.pixelRatio)
const ctx = canvas.getContext('2d')
ctx.scale(screen.pixelRatio, screen.pixelRatio)

const playerY = height * 0.83
let x = width / 2
let rockX = x
let rockY = 0
let score = 0
let best = 0
let phase = 'ready'
let visible = true
let lastTime = null
try {
  best = Number(wx.getStorageSync('dodge.best')) || 0
} catch (error) {
  console.warn('读取最高分失败', error)
}

function placeRock() {
  rockX = 12 + Math.random() * (width - 24)
  rockY = -12
}

function move(touch) {
  x = Math.max(12, Math.min(width - 12, touch.clientX))
}

wx.onTouchStart(event => {
  if (!visible || !event.touches.length) return
  if (phase !== 'playing') {
    phase = 'playing'
    lastTime = null
    score = 0
    placeRock()
  }
  move(event.touches[0])
})
wx.onTouchMove(event => {
  if (visible && phase === 'playing' && event.touches.length) move(event.touches[0])
})
wx.onHide(() => { visible = false })
wx.onShow(() => {
  visible = true
  lastTime = null
})

function update(dt) {
  const previousY = rockY
  rockY += height * 0.6 * dt
  if (Math.abs(x - rockX) < 24 && previousY < playerY + 24 && rockY > playerY - 24) {
    phase = 'over'
    if (score > best) {
      best = score
      try {
        wx.setStorageSync('dodge.best', best)
      } catch (error) {
        console.warn('保存最高分失败', error)
      }
    }
  } else if (rockY > height + 12) {
    score += 1
    placeRock()
  }
}

function draw() {
  ctx.fillStyle = '#172030'
  ctx.fillRect(0, 0, width, height)
  ctx.fillStyle = '#ffc085'
  ctx.fillRect(rockX - 12, rockY - 12, 24, 24)
  ctx.fillStyle = '#8ce8c0'
  ctx.fillRect(x - 12, playerY - 12, 24, 24)
  ctx.font = '18px sans-serif'
  ctx.textAlign = 'center'
  ctx.fillStyle = '#ffffff'
  ctx.fillText('得分 ' + score + '   最高 ' + best, width / 2, height * 0.15)
  if (phase !== 'playing') {
    const hint = phase === 'ready' ? '按住左右拖动，躲开落石' : '撞上了！轻触重开'
    ctx.fillText(hint, width / 2, height / 2)
  }
}

function frame(now) {
  if (visible) {
    const dt = lastTime === null ? 0 : Math.min(0.05, (now - lastTime) / 1000)
    lastTime = now
    if (phase === 'playing') update(dt)
    draw()
  }
  requestAnimationFrame(frame)
}
requestAnimationFrame(frame)

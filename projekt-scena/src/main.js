import * as THREE from 'three'

// 1. Scena i tło
const scena = new THREE.Scene()
scena.background = new THREE.Color(0x1a1a24)

// 2. Kamera VR (wysokość oczu stojącego gracza = 1.6m)[cite: 13]
const kamera = new THREE.PerspectiveCamera(
  70,
  window.innerWidth / window.innerHeight,
  0.1,
  100
)
kamera.position.set(0, 1.6, 0) // Gracz stoi w punkcie (0, 1.6, 0)[cite: 13]

// 3. Renderer WebGL dla WebXR
const renderer = new THREE.WebGLRenderer({ antialias: true })
renderer.setSize(window.innerWidth, window.innerHeight)
renderer.setPixelRatio(window.devicePixelRatio)
document.body.appendChild(renderer.domElement)

// 4. Dopasowanie do okna przeglądarki
window.addEventListener('resize', () => {
  kamera.aspect = window.innerWidth / window.innerHeight
  kamera.updateProjectionMatrix()
  renderer.setSize(window.innerWidth, window.innerHeight)
})

// 5. Oświetlenie (Niezbędne dla MeshStandardMaterial)
const swiatloOtoczenia = new THREE.AmbientLight(0xffffff, 0.6)
scena.add(swiatloOtoczenia)

const swiatloKierunkowe = new THREE.DirectionalLight(0xffffff, 0.8)
swiatloKierunkowe.position.set(2, 4, 2)
scena.add(swiatloKierunkowe)

// 6. Podłoga (PlaneGeometry w Y = 0.0)[cite: 14]
const podlogaGeometria = new THREE.PlaneGeometry(6, 6)
const podlogaMaterial = new THREE.MeshStandardMaterial({ color: 0x30303a, roughness: 0.8 })
const podloga = new THREE.Mesh(podlogaGeometria, podlogaMaterial)
podloga.rotation.x = -Math.PI / 2
podloga.position.y = 0
scena.add(podloga)

// 7. Stół roboczy (wysokość 0.8m, zlokalizowany 0.55m przed graczem)
const stolGeometria = new THREE.BoxGeometry(1.4, 0.8, 0.65)
const stolMaterial = new THREE.MeshStandardMaterial({ color: 0x4a3625, roughness: 0.6 })
const stol = new THREE.Mesh(stolGeometria, stolMaterial)
stol.position.set(0, 0.4, -0.55)
scena.add(stol)

// 8. Pojemniki (4 sztuki) - zróżnicowane KOLOREM i GABARYTEM[cite: 18]
const definicjePojemnikow = [
  { wymiar: [0.20, 0.16, 0.20], kolor: 0xee4444, x: -0.45 }, // Duży Czerwony
  { wymiar: [0.12, 0.10, 0.12], kolor: 0xee4444, x: -0.18 }, // Mały Czerwony
  { wymiar: [0.20, 0.16, 0.20], kolor: 0x4488ee, x: 0.18 },  // Duży Niebieski
  { wymiar: [0.12, 0.10, 0.12], kolor: 0x4488ee, x: 0.45 }   // Mały Niebieski
]

definicjePojemnikow.forEach((p) => {
  const geom = new THREE.BoxGeometry(p.wymiar[0], p.wymiar[1], p.wymiar[2])
  const mat = new THREE.MeshStandardMaterial({ color: p.kolor, roughness: 0.4 })
  const pojemnik = new THREE.Mesh(geom, mat)
  pojemnik.position.set(p.x, 0.8 + p.wymiar[1] / 2, -0.68)
  scena.add(pojemnik)
})

// 9. Klocki (6 sztuk) w ścisłym zasięgu ręki (Z = -0.42m od gracza)[cite: 14, 18]
const obiektyKlockow = []
const definicjeKlockow = [
  { skala: 0.09, kolor: 0xee4444, x: -0.35 },
  { skala: 0.05, kolor: 0xee4444, x: -0.20 },
  { skala: 0.09, kolor: 0x4488ee, x: -0.05 },
  { skala: 0.05, kolor: 0x4488ee, x: 0.10 },
  { skala: 0.09, kolor: 0xee4444, x: 0.25 },
  { skala: 0.05, kolor: 0x4488ee, x: 0.40 }
]

definicjeKlockow.forEach((k, idx) => {
  const geom = new THREE.BoxGeometry(k.skala, k.skala, k.skala)
  const mat = new THREE.MeshStandardMaterial({ color: k.kolor, roughness: 0.2 })
  const klocek = new THREE.Mesh(geom, mat)
  klocek.position.set(k.x, 0.8 + k.skala / 2, -0.42)
  scena.add(klocek)
  obiektyKlockow.push(klocek)
})

// 10. Pętla animacji (setAnimationLoop wymagana dla WebXR)[cite: 9]
renderer.setAnimationLoop((czas) => {
  const t = czas * 0.001
  
  // Obrót klocków sygnalizujący możliwość ich uchwycenia
  obiektyKlockow.forEach((klocek, idx) => {
    klocek.rotation.y = t * 0.6 + idx
  })

  renderer.render(scena, kamera)
})
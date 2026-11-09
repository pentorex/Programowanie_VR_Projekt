import * as THREE from 'three'
import { VRButton } from 'three/addons/webxr/VRButton.js'

const scena = new THREE.Scene()
scena.background = new THREE.Color(0x1a1a24)

const kamera = new THREE.PerspectiveCamera(
  70,
  window.innerWidth / window.innerHeight,
  0.1,
  100
)
kamera.position.set(0, 1.6, 0)
kamera.lookAt(0, 0.8, -0.6)

const renderer = new THREE.WebGLRenderer({ antialias: true })
renderer.setSize(window.innerWidth, window.innerHeight)
renderer.setPixelRatio(window.devicePixelRatio)
document.body.appendChild(renderer.domElement)

renderer.xr.enabled = true
document.body.appendChild(VRButton.createButton(renderer))

renderer.xr.setReferenceSpaceType('local-floor')

renderer.xr.addEventListener('sessionstart', () => {
  kamera.position.set(0, 0, 0)
  kamera.rotation.set(0, 0, 0)
})

renderer.xr.addEventListener('sessionend', () => {
  kamera.position.set(0, 1.6, 0)
  kamera.lookAt(0, 0.8, -0.6)
})

window.addEventListener('resize', () => {
  kamera.aspect = window.innerWidth / window.innerHeight
  kamera.updateProjectionMatrix()
  renderer.setSize(window.innerWidth, window.innerHeight)
})

const swiatloOtoczenia = new THREE.AmbientLight(0xffffff, 0.6)
scena.add(swiatloOtoczenia)

const swiatloKierunkowe = new THREE.DirectionalLight(0xffffff, 0.8)
swiatloKierunkowe.position.set(2, 4, 2)
scena.add(swiatloKierunkowe)

const podlogaGeometria = new THREE.PlaneGeometry(6, 6)
const podlogaMaterial = new THREE.MeshStandardMaterial({ color: 0x30303a, roughness: 0.8 })
const podloga = new THREE.Mesh(podlogaGeometria, podlogaMaterial)
podloga.rotation.x = -Math.PI / 2
podloga.position.y = 0
scena.add(podloga)

const wzorzecGeometria = new THREE.BoxGeometry(1.0, 1.0, 1.0)
const wzorzecMaterial = new THREE.MeshStandardMaterial({
  color: 0x00ffcc,
  wireframe: true
})
const szescianWzorcowy = new THREE.Mesh(wzorzecGeometria, wzorzecMaterial)
szescianWzorcowy.position.set(1.5, 0.5, -1.2)
scena.add(szescianWzorcowy)
const stolGeometria = new THREE.BoxGeometry(1.4, 0.8, 0.65)
const stolMaterial = new THREE.MeshStandardMaterial({ color: 0x4a3625, roughness: 0.6 })
const stol = new THREE.Mesh(stolGeometria, stolMaterial)
stol.position.set(0, 0.4, -0.55)
scena.add(stol)

const definicjePojemnikow = [
  { wymiar: [0.20, 0.16, 0.20], kolor: 0xee4444, x: -0.45 },
  { wymiar: [0.12, 0.10, 0.12], kolor: 0xee4444, x: -0.18 },
  { wymiar: [0.20, 0.16, 0.20], kolor: 0x4488ee, x: 0.18 },
  { wymiar: [0.12, 0.10, 0.12], kolor: 0x4488ee, x: 0.45 }
]

definicjePojemnikow.forEach((p) => {
  const geom = new THREE.BoxGeometry(p.wymiar[0], p.wymiar[1], p.wymiar[2])
  const mat = new THREE.MeshStandardMaterial({ color: p.kolor, roughness: 0.4 })
  const pojemnik = new THREE.Mesh(geom, mat)
  pojemnik.position.set(p.x, 0.8 + p.wymiar[1] / 2, -0.68)
  scena.add(pojemnik)
})

const obiektyKlockow = []
const definicjeKlockow = [
  { skala: 0.09, kolor: 0xee4444, x: -0.35 },
  { skala: 0.05, kolor: 0xee4444, x: -0.20 },
  { skala: 0.09, kolor: 0x4488ee, x: -0.05 },
  { skala: 0.05, kolor: 0x4488ee, x: 0.10 },
  { skala: 0.09, kolor: 0xee4444, x: 0.25 },
  { skala: 0.05, kolor: 0x4488ee, x: 0.40 }
]

definicjeKlockow.forEach((k) => {
  const geom = new THREE.BoxGeometry(k.skala, k.skala, k.skala)
  const mat = new THREE.MeshStandardMaterial({ color: k.kolor, roughness: 0.2 })
  const klocek = new THREE.Mesh(geom, mat)
  klocek.position.set(k.x, 0.8 + k.skala / 2, -0.42)
  scena.add(klocek)
  obiektyKlockow.push(klocek)
})

renderer.setAnimationLoop((czas) => {
  const t = czas * 0.001
  
  obiektyKlockow.forEach((klocek, idx) => {
    klocek.rotation.y = t * 0.6 + idx
  })

  renderer.render(scena, kamera)
})
import * as THREE from 'three'
import * as CANNON from 'https://cdn.jsdelivr.net/npm/cannon-es@0.20.0/dist/cannon-es.js'
import { VRButton } from 'three/addons/webxr/VRButton.js'
import { STOL_WYMIARY, STOL_POZYCJA } from './config.js'

export function utworzScene(swiatFizyczny, matFizycznyDomyslny) {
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
  scena.add(kamera)

  const renderer = new THREE.WebGLRenderer({ antialias: true })
  renderer.setSize(window.innerWidth, window.innerHeight)
  renderer.setPixelRatio(window.devicePixelRatio)
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFSoftShadowMap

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

  // Oświetlenie
  const swiatloWypelniajace = new THREE.HemisphereLight(0xdfe6f0, 0x404048, 1.2)
  scena.add(swiatloWypelniajace)

  const swiatloKierunkowe = new THREE.DirectionalLight(0xffffff, 1.8)
  swiatloKierunkowe.position.set(2, 4, 2)
  swiatloKierunkowe.castShadow = true
  swiatloKierunkowe.shadow.mapSize.set(1024, 1024)
  swiatloKierunkowe.shadow.camera.near = 0.5
  swiatloKierunkowe.shadow.camera.far = 20
  swiatloKierunkowe.shadow.camera.left = -2.5
  swiatloKierunkowe.shadow.camera.right = 2.5
  swiatloKierunkowe.shadow.camera.top = 2.5
  swiatloKierunkowe.shadow.camera.bottom = -2.5
  scena.add(swiatloKierunkowe)

  // Podłoga
  const podloga = new THREE.Mesh(
    new THREE.PlaneGeometry(6, 6),
    new THREE.MeshStandardMaterial({ color: 0x30303a, roughness: 0.8 })
  )
  podloga.rotation.x = -Math.PI / 2
  podloga.receiveShadow = true
  scena.add(podloga)

  const cialoPodlogi = new CANNON.Body({
    mass: 0,
    material: matFizycznyDomyslny,
    shape: new CANNON.Plane()
  })
  cialoPodlogi.quaternion.setFromEuler(-Math.PI / 2, 0, 0)
  swiatFizyczny.addBody(cialoPodlogi)

  // Sześcian wzorcowy
  const szescianWzorcowy = new THREE.Mesh(
    new THREE.BoxGeometry(1.0, 1.0, 1.0),
    new THREE.MeshStandardMaterial({ color: 0x00ffcc, wireframe: true })
  )
  szescianWzorcowy.position.set(1.5, 0.5, -1.2)
  scena.add(szescianWzorcowy)

  // Stół
  const stol = new THREE.Mesh(
    new THREE.BoxGeometry(STOL_WYMIARY.szer, STOL_WYMIARY.wys, STOL_WYMIARY.gleb),
    new THREE.MeshStandardMaterial({ color: 0x4a3625, roughness: 0.6 })
  )
  stol.position.copy(STOL_POZYCJA)
  stol.castShadow = true
  stol.receiveShadow = true
  scena.add(stol)

  const cialoStolu = new CANNON.Body({
    mass: 0,
    material: matFizycznyDomyslny,
    shape: new CANNON.Box(
      new CANNON.Vec3(STOL_WYMIARY.szer / 2, STOL_WYMIARY.wys / 2, STOL_WYMIARY.gleb / 2)
    ),
    position: new CANNON.Vec3(STOL_POZYCJA.x, STOL_POZYCJA.y, STOL_POZYCJA.z)
  })
  swiatFizyczny.addBody(cialoStolu)

  return { scena, kamera, renderer }
}
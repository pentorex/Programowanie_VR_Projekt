import * as THREE from 'three'
import { VRButton } from 'three/addons/webxr/VRButton.js'
import { XRControllerModelFactory } from 'three/addons/webxr/XRControllerModelFactory.js'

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

// Oświetlenie sceny (obecne w bazowym projekcie - zachowane)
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

const podlogaGeometria = new THREE.PlaneGeometry(6, 6)
const podlogaMaterial = new THREE.MeshStandardMaterial({ color: 0x30303a, roughness: 0.8 })
const podloga = new THREE.Mesh(podlogaGeometria, podlogaMaterial)
podloga.rotation.x = -Math.PI / 2
podloga.position.y = 0
podloga.receiveShadow = true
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
stol.castShadow = true
stol.receiveShadow = true
scena.add(stol)

const matPojemnikCzerwony = new THREE.MeshStandardMaterial({ color: 0xee4444, roughness: 0.4 })
const matPojemnikNiebieski = new THREE.MeshStandardMaterial({ color: 0x4488ee, roughness: 0.4 })

const definicjePojemnikow = [
  { wymiar: [0.20, 0.16, 0.20], material: matPojemnikCzerwony, x: -0.45 },
  { wymiar: [0.12, 0.10, 0.12], material: matPojemnikCzerwony, x: -0.18 },
  { wymiar: [0.20, 0.16, 0.20], material: matPojemnikNiebieski, x: 0.18 },
  { wymiar: [0.12, 0.10, 0.12], material: matPojemnikNiebieski, x: 0.45 }
]

definicjePojemnikow.forEach((p) => {
  const geom = new THREE.BoxGeometry(p.wymiar[0], p.wymiar[1], p.wymiar[2])
  const pojemnik = new THREE.Mesh(geom, p.material)
  pojemnik.position.set(p.x, 0.8 + p.wymiar[1] / 2, -0.68)
  pojemnik.castShadow = true
  pojemnik.receiveShadow = true
  scena.add(pojemnik)
})

// Zamiana wszystkich małych sześcianów na kule (każda z własnym materiałem do niezależnego podświetlania)
const obiektyKul = []
const definicjeKul = [
  { srednica: 0.09, kolor: 0xee4444, x: -0.35 },
  { srednica: 0.05, kolor: 0xee4444, x: -0.20 },
  { srednica: 0.09, kolor: 0x4488ee, x: -0.05 },
  { srednica: 0.05, kolor: 0x4488ee, x: 0.10 },
  { srednica: 0.09, kolor: 0xee4444, x: 0.25 },
  { srednica: 0.05, kolor: 0x4488ee, x: 0.40 }
]

definicjeKul.forEach((k) => {
  const promien = k.srednica / 2
  const geom = new THREE.SphereGeometry(promien, 24, 24)
  const mat = new THREE.MeshStandardMaterial({ color: k.kolor, roughness: 0.2 })
  const kula = new THREE.Mesh(geom, mat)
  kula.position.set(k.x, 0.8 + promien, -0.42)
  kula.castShadow = true
  kula.receiveShadow = true
  scena.add(kula)
  obiektyKul.push(kula)
})

// Kontrolery WebXR + wskazywanie i przenoszenie kul
const fabrykaModeli = new XRControllerModelFactory()

const kolorDomyslnyLinii = 0x00ffff
const kolorAktywnyLinii = 0xffaa00
const domyslnaDlugoscLinii = 1.0

const geometriaLinii = new THREE.BufferGeometry().setFromPoints([
  new THREE.Vector3(0, 0, 0),
  new THREE.Vector3(0, 0, -1)
])

function zawibruj(kontroler, moc = 0.4, czasMs = 40) {
  const zrodlo = kontroler.userData.zrodlo
  const aktuator = zrodlo?.gamepad?.hapticActuators?.[0]
  if (aktuator) {
    aktuator.pulse(moc, czasMs)
  }
}

function skonfigurujKontroler(indeks) {
  const kontroler = renderer.xr.getController(indeks)
  scena.add(kontroler)

  const chwyt = renderer.xr.getControllerGrip(indeks)
  chwyt.add(fabrykaModeli.createControllerModel(chwyt))
  scena.add(chwyt)

  const materialLinii = new THREE.LineBasicMaterial({ color: kolorDomyslnyLinii })
  const linia = new THREE.Line(geometriaLinii, materialLinii)
  linia.scale.z = domyslnaDlugoscLinii
  kontroler.add(linia)

  kontroler.userData.linia = linia
  kontroler.userData.wskazywany = null
  kontroler.userData.trzymany = null

  kontroler.addEventListener('selectstart', () => {
    materialLinii.color.setHex(kolorAktywnyLinii)
  })

  kontroler.addEventListener('selectend', () => {
    materialLinii.color.setHex(kolorDomyslnyLinii)
  })

  // Chwycenie i przenoszenie kuli (przycisk chwytu / squeeze)
  kontroler.addEventListener('squeezestart', () => {
    if (kontroler.userData.trzymany !== null) return

    const obiekt = kontroler.userData.wskazywany
    if (obiekt !== null) {
      const drugiKontroler = kontroler === kontroler0 ? kontroler1 : kontroler0
      if (drugiKontroler.userData.trzymany === obiekt) {
        drugiKontroler.userData.trzymany = null
      }

      kontroler.attach(obiekt)
      kontroler.userData.trzymany = obiekt

      zawibruj(kontroler, 0.5, 50)
      obiekt.material.emissive.setHex(0x665500)
      obiekt.scale.setScalar(1.15)
    }
  })

  // Odłożenie kuli w nowym miejscu
  kontroler.addEventListener('squeezeend', () => {
    const obiekt = kontroler.userData.trzymany
    if (obiekt !== null) {
      scena.attach(obiekt)
      kontroler.userData.trzymany = null

      obiekt.scale.setScalar(1.0)
      obiekt.material.emissive.setHex(
        kontroler.userData.wskazywany === obiekt ? 0x333333 : 0x000000
      )
      zawibruj(kontroler, 0.2, 25)
    }
  })

  kontroler.addEventListener('connected', (zdarzenie) => {
    kontroler.userData.zrodlo = zdarzenie.data
  })

  return kontroler
}

const kontroler0 = skonfigurujKontroler(0)
const kontroler1 = skonfigurujKontroler(1)

const promien = new THREE.Raycaster()
const macierzObrotu = new THREE.Matrix4()

function aktualizujWskazywanie(kontroler, obiekty) {
  if (kontroler.userData.trzymany !== null) {
    kontroler.userData.linia.visible = false
    return
  }
  kontroler.userData.linia.visible = true

  macierzObrotu.identity().extractRotation(kontroler.matrixWorld)
  promien.ray.origin.setFromMatrixPosition(kontroler.matrixWorld)
  promien.ray.direction.set(0, 0, -1).applyMatrix4(macierzObrotu)

  const trafienia = promien.intersectObjects(obiekty, false)
  const nowyWskazywany = trafienia.length > 0 ? trafienia[0].object : null
  const poprzedniWskazywany = kontroler.userData.wskazywany

  if (poprzedniWskazywany !== nowyWskazywany) {
    if (poprzedniWskazywany !== null) {
      const drugiKontroler = kontroler === kontroler0 ? kontroler1 : kontroler0
      if (
        drugiKontroler.userData.wskazywany !== poprzedniWskazywany &&
        drugiKontroler.userData.trzymany !== poprzedniWskazywany
      ) {
        poprzedniWskazywany.material.emissive.setHex(0x000000)
      }
    }

    if (nowyWskazywany !== null) {
      const drugiKontroler = kontroler === kontroler0 ? kontroler1 : kontroler0
      if (drugiKontroler.userData.trzymany !== nowyWskazywany) {
        nowyWskazywany.material.emissive.setHex(0x333333)
      }
    }

    kontroler.userData.wskazywany = nowyWskazywany
  }

  if (trafienia.length > 0) {
    kontroler.userData.linia.scale.z = trafienia[0].distance
  } else {
    kontroler.userData.linia.scale.z = domyslnaDlugoscLinii
  }
}

window.addEventListener('keydown', (e) => {
  if (e.key.toLowerCase() === 'm') {
    console.log('--- STATYSTYKI RENDEROWANIA ---')
    console.log('Wywołania rysowania:', renderer.info.render.calls)
    console.log('Trójkąty:', renderer.info.render.triangles)
    console.log('Programy cieniujące:', renderer.info.programs.length)
  }
})

renderer.setAnimationLoop((czas) => {
  const t = czas * 0.001

  obiektyKul.forEach((kula, idx) => {
    if (kontroler0.userData.trzymany !== kula && kontroler1.userData.trzymany !== kula) {
      kula.rotation.y = t * 0.6 + idx
    }
  })

  aktualizujWskazywanie(kontroler0, obiektyKul)
  aktualizujWskazywanie(kontroler1, obiektyKul)

  renderer.render(scena, kamera)
})
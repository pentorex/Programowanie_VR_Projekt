import * as THREE from 'three'
import * as CANNON from 'https://cdn.jsdelivr.net/npm/cannon-es@0.20.0/dist/cannon-es.js'
import { VRButton } from 'three/addons/webxr/VRButton.js'
import { STOL_WYMIARY, STOL_POZYCJA } from './config.js'

/**
 * Definicje palet kolorystycznych, oświetlenia i mgły dla losowanych wariantów scenerii.
 */
const MOTYWY_SCENY = [
  {
    id: 'laboratorium',
    nazwa: 'Laboratorium Cyber',
    tloHex: 0x1a1a24,
    mglaHex: 0x1a1a24,
    podlogaHex: 0x30303a,
    stolHex: 0x4a3625,
    nieboHex: 0xdfe6f0,
    ziemiaHex: 0x404048,
    swiatloKierunkoweHex: 0xffffff,
    intensywnoscKierunkowa: 1.8
  },
  {
    id: 'kosmos',
    nazwa: 'Stacja Orbitalna',
    tloHex: 0x060812,
    mglaHex: 0x060812,
    podlogaHex: 0x1d2233,
    stolHex: 0x2c3545,
    nieboHex: 0x99bbff,
    ziemiaHex: 0x151824,
    swiatloKierunkoweHex: 0xddeeff,
    intensywnoscKierunkowa: 2.0
  },
  {
    id: 'magazyn',
    nazwa: 'Hala Logistyczna',
    tloHex: 0x26201b,
    mglaHex: 0x26201b,
    podlogaHex: 0x3b3530,
    stolHex: 0x5c4028,
    nieboHex: 0xffdfb8,
    ziemiaHex: 0x3d3026,
    swiatloKierunkoweHex: 0xffeedd,
    intensywnoscKierunkowa: 1.9
  },
  {
    id: 'dziedziniec',
    nazwa: 'Jasne Studio',
    tloHex: 0x7da9d6,
    mglaHex: 0x7da9d6,
    podlogaHex: 0x556b52,
    stolHex: 0x6e4f32,
    nieboHex: 0xffffff,
    ziemiaHex: 0x5c6e58,
    swiatloKierunkoweHex: 0xfff8e7,
    intensywnoscKierunkowa: 2.1
  }
]

/**
 * Usuwa wszystkie obiekty potomne z grupy dekoracji i zwalnia ich zasoby GPU (geometrie oraz materiały).
 */
function wyczyscGrupe(grupa) {
  while (grupa.children.length > 0) {
    const dziecko = grupa.children[0]
    grupa.remove(dziecko)
    if (dziecko.geometry) dziecko.geometry.dispose()
    if (dziecko.material) {
      if (Array.isArray(dziecko.material)) {
        dziecko.material.forEach((m) => m.dispose())
      } else {
        dziecko.material.dispose()
      }
    }
  }
}

/**
 * Tworzy dekoracje 3D właściwe dla wybranego motywu sceny i zwraca funkcję
 * animującą elementy otoczenia w pętli renderowania.
 */
function zbudujDekoracjeMotywu(grupa, idMotywu) {
  wyczyscGrupe(grupa)

  if (idMotywu === 'laboratorium') {
    const szescian = new THREE.Mesh(
      new THREE.BoxGeometry(1.0, 1.0, 1.0),
      new THREE.MeshStandardMaterial({ color: 0x00ffcc, wireframe: true })
    )
    szescian.position.set(1.5, 0.55, -1.2)
    grupa.add(szescian)

    const okragMat = new THREE.MeshBasicMaterial({
      color: 0x00ffcc,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.7
    })
    const okrag = new THREE.Mesh(new THREE.RingGeometry(1.8, 1.86, 48), okragMat)
    okrag.rotation.x = -Math.PI / 2
    okrag.position.y = 0.005
    grupa.add(okrag)

    return (czasSek) => {
      szescian.rotation.y = czasSek * 0.35
      szescian.position.y = 0.55 + Math.sin(czasSek * 1.6) * 0.04
      okragMat.opacity = 0.45 + Math.abs(Math.sin(czasSek * 1.8)) * 0.45
    }
  }

  if (idMotywu === 'kosmos') {
    const liczbaGwiazd = 260
    const pozycje = new Float32Array(liczbaGwiazd * 3)
    for (let i = 0; i < liczbaGwiazd; i++) {
      const kat = Math.random() * Math.PI * 2
      const promien = 6 + Math.random() * 14
      pozycje[i * 3] = Math.cos(kat) * promien
      pozycje[i * 3 + 1] = 0.5 + Math.random() * 10
      pozycje[i * 3 + 2] = Math.sin(kat) * promien
    }
    const geomGwiazd = new THREE.BufferGeometry()
    geomGwiazd.setAttribute('position', new THREE.BufferAttribute(pozycje, 3))
    const gwiazdy = new THREE.Points(
      geomGwiazd,
      new THREE.PointsMaterial({ color: 0xffffff, size: 0.08 })
    )
    grupa.add(gwiazdy)

    const pierscien = new THREE.Mesh(
      new THREE.TorusGeometry(4.5, 0.06, 12, 64),
      new THREE.MeshStandardMaterial({ color: 0x4488ee, emissive: 0x112244, wireframe: true })
    )
    pierscien.position.set(0, 1.6, -2.5)
    pierscien.rotation.x = 0.35
    grupa.add(pierscien)

    return (czasSek) => {
      gwiazdy.rotation.y = czasSek * 0.03
      pierscien.rotation.z = czasSek * 0.12
      pierscien.rotation.y = Math.sin(czasSek * 0.25) * 0.25
    }
  }

  if (idMotywu === 'magazyn') {
    const matSlupa = new THREE.MeshStandardMaterial({ color: 0xd97724, roughness: 0.5 })
    const matSygnalizator = new THREE.MeshStandardMaterial({
      color: 0xffaa00,
      emissive: 0xff6600,
      emissiveIntensity: 0.6
    })
    const pozycjeSlupow = [
      [-1.7, 1.1, -1.6],
      [1.7, 1.1, -1.6],
      [-1.7, 1.1, 1.2],
      [1.7, 1.1, 1.2]
    ]
    pozycjeSlupow.forEach(([x, y, z]) => {
      const slup = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.2, 0.14), matSlupa)
      slup.position.set(x, y, z)
      slup.castShadow = true
      grupa.add(slup)

      const pas = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.08, 0.16), matSygnalizator)
      pas.position.set(x, 1.95, z)
      grupa.add(pas)
    })

    return (czasSek) => {
      matSygnalizator.emissiveIntensity = 0.35 + Math.abs(Math.sin(czasSek * 2.4)) * 0.85
    }
  }

  if (idMotywu === 'dziedziniec') {
    const matPnia = new THREE.MeshStandardMaterial({ color: 0x6b4423, roughness: 0.9 })
    const matKorony = new THREE.MeshStandardMaterial({ color: 0x2e8b57, roughness: 0.7 })
    const korony = []

    ;[
      [-1.6, -1.5],
      [1.6, -1.5]
    ].forEach(([x, z], idx) => {
      const pien = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 0.9, 10), matPnia)
      pien.position.set(x, 0.45, z)
      pien.castShadow = true
      grupa.add(pien)

      const korona = new THREE.Mesh(new THREE.DodecahedronGeometry(0.45, 0), matKorony)
      korona.position.set(x, 1.15, z)
      korona.castShadow = true
      grupa.add(korona)
      korony.push({ mesh: korona, faza: idx * 1.4 })
    })

    return (czasSek) => {
      korony.forEach((k) => {
        k.mesh.rotation.z = Math.sin(czasSek * 1.3 + k.faza) * 0.08
        k.mesh.rotation.x = Math.cos(czasSek * 1.0 + k.faza) * 0.05
      })
    }
  }

  return () => {}
}

/**
 * Inicjalizuje główną scenę Three.js, kamerę, renderer WebGL z obsługą WebXR (`local-floor`),
 * oświetlenie kierunkowe z cieniami, bryły fizyczne podłogi i stołu oraz menedżer motywów.
 */
export function utworzScene(swiatFizyczny, matFizycznyDomyslny) {
  const scena = new THREE.Scene()
  scena.background = new THREE.Color(0x1a1a24)
  scena.fog = new THREE.Fog(0x1a1a24, 6, 22)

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

  // Resetowanie transformacji kamery przy wejściu do sesji VR (pozycję przejmuje tracking gogli)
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

  // Oświetlenie sceny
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

  // Podłoga (siatka 3D + nieskończona płaszczyzna fizyczna)
  const podlogaMaterial = new THREE.MeshStandardMaterial({ color: 0x30303a, roughness: 0.8 })
  const podloga = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), podlogaMaterial)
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

  // Stół roboczy (siatka 3D + statyczny prostopadłościan fizyczny)
  const stolMaterial = new THREE.MeshStandardMaterial({ color: 0x4a3625, roughness: 0.6 })
  const stol = new THREE.Mesh(
    new THREE.BoxGeometry(STOL_WYMIARY.szer, STOL_WYMIARY.wys, STOL_WYMIARY.gleb),
    stolMaterial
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

  const motywGrupa = new THREE.Group()
  scena.add(motywGrupa)

  let ostatniIndeksMotywu = -1
  let funkcjaAnimacjiMotywu = () => {}

  /**
   * Losuje motyw scenerii różny od poprzedniego i aplikuje jego kolorystykę oraz dekoracje.
   * @returns {string} Nazwa wylosowanego motywu.
   */
  function wylosujMotywSceny() {
    let indeks = Math.floor(Math.random() * MOTYWY_SCENY.length)
    if (indeks === ostatniIndeksMotywu && MOTYWY_SCENY.length > 1) {
      indeks = (indeks + 1) % MOTYWY_SCENY.length
    }
    ostatniIndeksMotywu = indeks
    const motyw = MOTYWY_SCENY[indeks]

    scena.background.setHex(motyw.tloHex)
    scena.fog.color.setHex(motyw.mglaHex)
    podlogaMaterial.color.setHex(motyw.podlogaHex)
    stolMaterial.color.setHex(motyw.stolHex)

    swiatloWypelniajace.color.setHex(motyw.nieboHex)
    swiatloWypelniajace.groundColor.setHex(motyw.ziemiaHex)
    swiatloKierunkowe.color.setHex(motyw.swiatloKierunkoweHex)
    swiatloKierunkowe.intensity = motyw.intensywnoscKierunkowa

    funkcjaAnimacjiMotywu = zbudujDekoracjeMotywu(motywGrupa, motyw.id)
    return motyw.nazwa
  }

  wylosujMotywSceny()

  return {
    scena,
    kamera,
    renderer,
    wylosujMotywSceny,
    aktualizujAnimacjeMotywu: (czasSek) => funkcjaAnimacjiMotywu(czasSek)
  }
}
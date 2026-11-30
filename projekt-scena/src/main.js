import * as THREE from 'three'
import * as CANNON from 'https://cdn.jsdelivr.net/npm/cannon-es@0.20.0/dist/cannon-es.js'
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
scena.add(kamera) // Kamera dodana do sceny, aby podpięty do niej HUD był zawsze widoczny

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

// --- STANY GRY, STATYSTYKI I REKORD (LOCALSTORAGE) ---
const STAN_GRY = {
  MENU: 'MENU',
  GRA: 'GRA',
  WYGRANA: 'WYGRANA',
  PRZEGRANA: 'PRZEGRANA'
}

let stanGry = STAN_GRY.MENU
let liczbaBledow = 0
let liczbaUpuszczen = 0
let czasRozgrywki = 0
const MAX_BLEDOW = 3
const KLUCZ_REKORDU = 'vr_sortowanie_kul_rekord_v1'

function wczytajRekord() {
  try {
    const surowe = localStorage.getItem(KLUCZ_REKORDU)
    return surowe ? JSON.parse(surowe) : null
  } catch {
    return null
  }
}

let najlepszyWynik = wczytajRekord()

function formatujCzas(sekundy) {
  const min = Math.floor(sekundy / 60)
  const sek = Math.floor(sekundy % 60)
  const dziesiate = Math.floor((sekundy * 10) % 10)
  return `${String(min).padStart(2, '0')}:${String(sek).padStart(2, '0')}.${dziesiate}`
}

function sformatujTekstRekordu() {
  if (!najlepszyWynik) {
    return 'Rekord: --:--.- - 0 - 0 (brak)'
  }
  return `Rekord: ${formatujCzas(najlepszyWynik.czas)} - ${najlepszyWynik.bledy} - ${najlepszyWynik.upuszczenia}`
}

function zapiszJesliRekord() {
  const nowy = {
    czas: Number(czasRozgrywki.toFixed(1)),
    bledy: liczbaBledow,
    upuszczenia: liczbaUpuszczen
  }

  const czyLepszy =
    !najlepszyWynik ||
    nowy.bledy < najlepszyWynik.bledy ||
    (nowy.bledy === najlepszyWynik.bledy && nowy.upuszczenia < najlepszyWynik.upuszczenia) ||
    (nowy.bledy === najlepszyWynik.bledy &&
      nowy.upuszczenia === najlepszyWynik.upuszczenia &&
      nowy.czas < najlepszyWynik.czas)

  if (czyLepszy) {
    najlepszyWynik = nowy
    try {
      localStorage.setItem(KLUCZ_REKORDU, JSON.stringify(najlepszyWynik))
    } catch {
      // Ignoruj brak dostępu do localStorage
    }
    return true
  }
  return false
}

// --- PANEL MENU GŁÓWNEGO W PRZESTRZENI 3D (START + WYJŚCIE + REKORD) ---
const menuGrupa = new THREE.Group()
menuGrupa.position.set(0, 1.38, -1.05)
scena.add(menuGrupa)

const menuCanvas = document.createElement('canvas')
menuCanvas.width = 960
menuCanvas.height = 540
const menuCtx = menuCanvas.getContext('2d')
const menuTekstura = new THREE.CanvasTexture(menuCanvas)

const menuTloSiatka = new THREE.Mesh(
  new THREE.PlaneGeometry(0.96, 0.54),
  new THREE.MeshBasicMaterial({ map: menuTekstura, transparent: true })
)
menuGrupa.add(menuTloSiatka)

const przyciskiMenu = []

function utworzPrzyciskMenu(etykieta, kolorTla, kolorHover, yLokalne, akcja) {
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 128
  const ctx = canvas.getContext('2d')
  const tekstura = new THREE.CanvasTexture(canvas)

  function rysuj(najechany) {
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    ctx.fillStyle = najechany ? kolorHover : kolorTla
    ctx.beginPath()
    ctx.roundRect(8, 8, canvas.width - 16, canvas.height - 16, 22)
    ctx.fill()

    ctx.lineWidth = 5
    ctx.strokeStyle = '#ffffff'
    ctx.stroke()

    ctx.font = 'bold 48px sans-serif'
    ctx.fillStyle = '#ffffff'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(etykieta, canvas.width / 2, canvas.height / 2)
    tekstura.needsUpdate = true
  }

  rysuj(false)

  const siatka = new THREE.Mesh(
    new THREE.PlaneGeometry(0.44, 0.11),
    new THREE.MeshBasicMaterial({ map: tekstura, transparent: true })
  )
  siatka.position.set(0, yLokalne, 0.01)
  siatka.userData.rysuj = rysuj
  siatka.userData.akcja = akcja
  siatka.userData.najechany = false

  menuGrupa.add(siatka)
  przyciskiMenu.push(siatka)
  return siatka
}

function odswiezTloMenu() {
  menuCtx.clearRect(0, 0, menuCanvas.width, menuCanvas.height)

  menuCtx.fillStyle = 'rgba(16, 18, 28, 0.92)'
  menuCtx.beginPath()
  menuCtx.roundRect(16, 16, menuCanvas.width - 32, menuCanvas.height - 32, 28)
  menuCtx.fill()

  menuCtx.lineWidth = 4
  menuCtx.strokeStyle = '#4488ee'
  menuCtx.stroke()

  menuCtx.font = 'bold 54px sans-serif'
  menuCtx.fillStyle = '#ffffff'
  menuCtx.textAlign = 'center'
  menuCtx.textBaseline = 'top'
  menuCtx.fillText('SORTOWANIE KUL VR', menuCanvas.width / 2, 46)

  menuCtx.font = '26px sans-serif'
  menuCtx.fillStyle = '#b8c4d8'
  menuCtx.fillText('Dopasuj kolor i rozmiar kul do pojemników', menuCanvas.width / 2, 114)

  // Pasek rekordu poniżej przycisków START oraz WYJŚCIE
  menuCtx.font = 'bold 28px sans-serif'
  menuCtx.fillStyle = '#00ffcc'
  menuCtx.fillText(sformatujTekstRekordu(), menuCanvas.width / 2, 446)

  menuTekstura.needsUpdate = true
}

utworzPrzyciskMenu('START', '#1f7a3f', '#2ba857', 0.03, () => {
  rozpocznijNowaGre()
})

utworzPrzyciskMenu('WYJŚCIE', '#8f2424', '#c43333', -0.11, () => {
  wyjdzZGry()
})

odswiezTloMenu()

// --- HUD 3D NA ŚRODKU POLA WIDZENIA (WIDOCZNY RÓWNIEŻ W GOGLACH VR) ---
const hudCanvas = document.createElement('canvas')
hudCanvas.width = 760
hudCanvas.height = 340
const hudCtx = hudCanvas.getContext('2d')
const hudTekstura = new THREE.CanvasTexture(hudCanvas)

const hudMaterial = new THREE.MeshBasicMaterial({
  map: hudTekstura,
  transparent: true,
  depthTest: false,
  depthWrite: false
})
const hudSiatka = new THREE.Mesh(new THREE.PlaneGeometry(0.52, 0.23), hudMaterial)
hudSiatka.position.set(0, 0.09, -0.65)
hudSiatka.renderOrder = 999
kamera.add(hudSiatka)

let czyNowyRekord = false

function aktualizujHUD() {
  hudCtx.clearRect(0, 0, hudCanvas.width, hudCanvas.height)

  if (stanGry === STAN_GRY.MENU) {
    hudTekstura.needsUpdate = true
    return
  }

  // Tryb aktywnej rozgrywki: wyłącznie znaki błędów X (bez komunikatu startowego)
  if (stanGry === STAN_GRY.GRA) {
    if (liczbaBledow === 0) {
      hudTekstura.needsUpdate = true
      return
    }

    hudCtx.fillStyle = 'rgba(15, 15, 22, 0.78)'
    hudCtx.beginPath()
    hudCtx.roundRect(16, 16, hudCanvas.width - 32, 165, 20)
    hudCtx.fill()

    hudCtx.textAlign = 'center'
    hudCtx.textBaseline = 'top'
    hudCtx.font = 'bold 92px sans-serif'
    hudCtx.fillStyle = '#ff3333'
    const znakiX = Array(liczbaBledow).fill('X').join('  ')
    hudCtx.fillText(znakiX, hudCanvas.width / 2, 34)

    hudTekstura.needsUpdate = true
    return
  }

  // Ekran końcowy: WYGRANA lub PRZEGRANA
  hudCtx.fillStyle = 'rgba(14, 16, 26, 0.88)'
  hudCtx.beginPath()
  hudCtx.roundRect(14, 14, hudCanvas.width - 28, hudCanvas.height - 28, 22)
  hudCtx.fill()

  hudCtx.lineWidth = 4
  hudCtx.strokeStyle = stanGry === STAN_GRY.WYGRANA ? '#33dd77' : '#ff4444'
  hudCtx.stroke()

  hudCtx.textAlign = 'center'
  hudCtx.textBaseline = 'top'

  if (stanGry === STAN_GRY.WYGRANA) {
    hudCtx.font = 'bold 46px sans-serif'
    hudCtx.fillStyle = '#44ff88'
    hudCtx.fillText(
      czyNowyRekord ? 'ZWYCIĘSTWO! - NOWY REKORD' : 'ZWYCIĘSTWO!',
      hudCanvas.width / 2,
      30
    )

    hudCtx.font = 'bold 28px sans-serif'
    hudCtx.fillStyle = '#ffffff'
    hudCtx.fillText(
      `Czas: ${formatujCzas(czasRozgrywki)}   |   Błędy: ${liczbaBledow}   |   Upuszczenia: ${liczbaUpuszczen}`,
      hudCanvas.width / 2,
      106
    )

    hudCtx.font = '24px sans-serif'
    hudCtx.fillStyle = '#00ffcc'
    hudCtx.fillText(sformatujTekstRekordu(), hudCanvas.width / 2, 164)

    hudCtx.font = '24px sans-serif'
    hudCtx.fillStyle = '#cccccc'
    hudCtx.fillText('Klawisz R lub oba spusty = powrót do menu', hudCanvas.width / 2, 238)
  } else {
    hudCtx.font = 'bold 74px sans-serif'
    hudCtx.fillStyle = '#ff3333'
    hudCtx.fillText('X  X  X', hudCanvas.width / 2, 26)

    hudCtx.font = 'bold 38px sans-serif'
    hudCtx.fillStyle = '#ffffff'
    hudCtx.fillText('KONIEC GRY!', hudCanvas.width / 2, 118)

    hudCtx.font = '24px sans-serif'
    hudCtx.fillStyle = '#b8c4d8'
    hudCtx.fillText(
      `Czas: ${formatujCzas(czasRozgrywki)}  |  Upuszczenia: ${liczbaUpuszczen}`,
      hudCanvas.width / 2,
      176
    )

    hudCtx.font = '24px sans-serif'
    hudCtx.fillStyle = '#cccccc'
    hudCtx.fillText('Klawisz R lub oba spusty = powrót do menu', hudCanvas.width / 2, 238)
  }

  hudTekstura.needsUpdate = true
}

aktualizujHUD()

// --- INICJALIZACJA ŚWIATA FIZYCZNEGO (CANNON-ES) ---
const swiatFizyczny = new CANNON.World()
swiatFizyczny.gravity.set(0, -9.81, 0)
swiatFizyczny.broadphase = new CANNON.SAPBroadphase(swiatFizyczny)
swiatFizyczny.allowSleep = true

const matFizycznyDomyslny = new CANNON.Material('domyslny')
const matFizycznyKula = new CANNON.Material('kula')

const kontaktKulaPowierzchnia = new CANNON.ContactMaterial(
  matFizycznyKula,
  matFizycznyDomyslny,
  {
    friction: 0.4,
    restitution: 0.35
  }
)

const kontaktKulaKula = new CANNON.ContactMaterial(
  matFizycznyKula,
  matFizycznyKula,
  {
    friction: 0.3,
    restitution: 0.5
  }
)

swiatFizyczny.addContactMaterial(kontaktKulaPowierzchnia)
swiatFizyczny.addContactMaterial(kontaktKulaKula)

// --- OŚWIETLENIE ---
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

// --- PODŁOGA (THREE.JS + CANNON) ---
const podlogaGeometria = new THREE.PlaneGeometry(6, 6)
const podlogaMaterial = new THREE.MeshStandardMaterial({ color: 0x30303a, roughness: 0.8 })
const podloga = new THREE.Mesh(podlogaGeometria, podlogaMaterial)
podloga.rotation.x = -Math.PI / 2
podloga.position.y = 0
podloga.receiveShadow = true
scena.add(podloga)

const cialoPodlogi = new CANNON.Body({
  mass: 0,
  material: matFizycznyDomyslny,
  shape: new CANNON.Plane()
})
cialoPodlogi.quaternion.setFromEuler(-Math.PI / 2, 0, 0)
swiatFizyczny.addBody(cialoPodlogi)

// --- SZEŚCIAN WZORCOWY ---
const wzorzecGeometria = new THREE.BoxGeometry(1.0, 1.0, 1.0)
const wzorzecMaterial = new THREE.MeshStandardMaterial({
  color: 0x00ffcc,
  wireframe: true
})
const szescianWzorcowy = new THREE.Mesh(wzorzecGeometria, wzorzecMaterial)
szescianWzorcowy.position.set(1.5, 0.5, -1.2)
scena.add(szescianWzorcowy)

// --- STÓŁ (THREE.JS + CANNON) ---
const STOL_WYMIARY = { szer: 1.4, wys: 0.8, gleb: 0.65 }
const STOL_POZYCJA = new THREE.Vector3(0, 0.4, -0.55)

const stolGeometria = new THREE.BoxGeometry(
  STOL_WYMIARY.szer,
  STOL_WYMIARY.wys,
  STOL_WYMIARY.gleb
)
const stolMaterial = new THREE.MeshStandardMaterial({ color: 0x4a3625, roughness: 0.6 })
const stol = new THREE.Mesh(stolGeometria, stolMaterial)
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

// --- OTWARTE POJEMNIKI (GRAFIKA + ZŁOŻONE BRYŁY FIZYCZNE) ---
function utworzPojemnik(szer, wys, gleb, materialBazowy, pozycja, grubosc = 0.01) {
  const grupa = new THREE.Group()
  grupa.position.copy(pozycja)
  const wysScianki = wys - grubosc

  const material = materialBazowy.clone()

  const cialoPojemnika = new CANNON.Body({
    mass: 0,
    material: matFizycznyDomyslny,
    position: new CANNON.Vec3(pozycja.x, pozycja.y, pozycja.z)
  })

  // 1. Dno
  const dno = new THREE.Mesh(new THREE.BoxGeometry(szer, grubosc, gleb), material)
  dno.position.set(0, grubosc / 2, 0)
  grupa.add(dno)
  cialoPojemnika.addShape(
    new CANNON.Box(new CANNON.Vec3(szer / 2, grubosc / 2, gleb / 2)),
    new CANNON.Vec3(0, grubosc / 2, 0)
  )

  // 2. Ścianka przednia i tylna
  const geomPrzodTyl = new THREE.BoxGeometry(szer, wysScianki, grubosc)
  const shapePrzodTyl = new CANNON.Box(new CANNON.Vec3(szer / 2, wysScianki / 2, grubosc / 2))

  const scianaPrzednia = new THREE.Mesh(geomPrzodTyl, material)
  scianaPrzednia.position.set(0, grubosc + wysScianki / 2, gleb / 2 - grubosc / 2)
  grupa.add(scianaPrzednia)
  cialoPojemnika.addShape(
    shapePrzodTyl,
    new CANNON.Vec3(0, grubosc + wysScianki / 2, gleb / 2 - grubosc / 2)
  )

  const scianaTylna = new THREE.Mesh(geomPrzodTyl, material)
  scianaTylna.position.set(0, grubosc + wysScianki / 2, -gleb / 2 + grubosc / 2)
  grupa.add(scianaTylna)
  cialoPojemnika.addShape(
    shapePrzodTyl,
    new CANNON.Vec3(0, grubosc + wysScianki / 2, -gleb / 2 + grubosc / 2)
  )

  // 3. Ścianka lewa i prawa
  const geomLewaPrawa = new THREE.BoxGeometry(grubosc, wysScianki, gleb - 2 * grubosc)
  const shapeLewaPrawa = new CANNON.Box(
    new CANNON.Vec3(grubosc / 2, wysScianki / 2, (gleb - 2 * grubosc) / 2)
  )

  const scianaLewa = new THREE.Mesh(geomLewaPrawa, material)
  scianaLewa.position.set(-szer / 2 + grubosc / 2, grubosc + wysScianki / 2, 0)
  grupa.add(scianaLewa)
  cialoPojemnika.addShape(
    shapeLewaPrawa,
    new CANNON.Vec3(-szer / 2 + grubosc / 2, grubosc + wysScianki / 2, 0)
  )

  const scianaPrawa = new THREE.Mesh(geomLewaPrawa, material)
  scianaPrawa.position.set(szer / 2 - grubosc / 2, grubosc + wysScianki / 2, 0)
  grupa.add(scianaPrawa)
  cialoPojemnika.addShape(
    shapeLewaPrawa,
    new CANNON.Vec3(szer / 2 - grubosc / 2, grubosc + wysScianki / 2, 0)
  )

  grupa.children.forEach((scianka) => {
    scianka.castShadow = true
    scianka.receiveShadow = true
  })

  grupa.userData.wymiary = { szer, wys, gleb, grubosc }
  grupa.userData.material = material
  scena.add(grupa)
  swiatFizyczny.addBody(cialoPojemnika)

  return grupa
}

const matPojemnikCzerwony = new THREE.MeshStandardMaterial({ color: 0xee4444, roughness: 0.4 })
const matPojemnikNiebieski = new THREE.MeshStandardMaterial({ color: 0x4488ee, roughness: 0.4 })

const obiektyPojemnikow = []
// Powiększone duże pojemniki (0.28 x 0.18 x 0.28), aby swobodnie zmieścić dwie duże kule obok siebie
const definicjePojemnikow = [
  { wymiar: [0.28, 0.18, 0.28], material: matPojemnikCzerwony, x: -0.46, kolorNazwa: 'czerwony', rozmiarNazwa: 'duzy' },
  { wymiar: [0.12, 0.10, 0.12], material: matPojemnikCzerwony, x: -0.17, kolorNazwa: 'czerwony', rozmiarNazwa: 'maly' },
  { wymiar: [0.28, 0.18, 0.28], material: matPojemnikNiebieski, x: 0.17, kolorNazwa: 'niebieski', rozmiarNazwa: 'duzy' },
  { wymiar: [0.12, 0.10, 0.12], material: matPojemnikNiebieski, x: 0.46, kolorNazwa: 'niebieski', rozmiarNazwa: 'maly' }
]

definicjePojemnikow.forEach((p) => {
  const pojemnik = utworzPojemnik(
    p.wymiar[0],
    p.wymiar[1],
    p.wymiar[2],
    p.material,
    new THREE.Vector3(p.x, 0.8, -0.68)
  )
  pojemnik.userData.kolor = p.kolorNazwa
  pojemnik.userData.rozmiar = p.rozmiarNazwa
  obiektyPojemnikow.push(pojemnik)
})

// --- KULE Z FIZYKĄ ---
const obiektyKul = []
const definicjeKul = [
  { srednica: 0.13, kolor: 0xee4444, x: -0.35, masa: 0.25, kolorNazwa: 'czerwony', rozmiarNazwa: 'duzy' },
  { srednica: 0.05, kolor: 0xee4444, x: -0.20, masa: 0.08, kolorNazwa: 'czerwony', rozmiarNazwa: 'maly' },
  { srednica: 0.13, kolor: 0x4488ee, x: -0.05, masa: 0.25, kolorNazwa: 'niebieski', rozmiarNazwa: 'duzy' },
  { srednica: 0.05, kolor: 0x4488ee, x: 0.10, masa: 0.08, kolorNazwa: 'niebieski', rozmiarNazwa: 'maly' },
  { srednica: 0.13, kolor: 0xee4444, x: 0.25, masa: 0.25, kolorNazwa: 'czerwony', rozmiarNazwa: 'duzy' },
  { srednica: 0.05, kolor: 0x4488ee, x: 0.40, masa: 0.08, kolorNazwa: 'niebieski', rozmiarNazwa: 'maly' }
]

definicjeKul.forEach((k) => {
  const promien = k.srednica / 2
  const geom = new THREE.SphereGeometry(promien, 24, 24)
  const mat = new THREE.MeshStandardMaterial({ color: k.kolor, roughness: 0.2 })
  const kula = new THREE.Mesh(geom, mat)

  const pozycjaStartowa = new THREE.Vector3(k.x, 0.8 + promien + 0.02, -0.40)
  kula.position.copy(pozycjaStartowa)
  kula.castShadow = true
  kula.receiveShadow = true
  scena.add(kula)

  const cialoKuli = new CANNON.Body({
    mass: k.masa,
    material: matFizycznyKula,
    shape: new CANNON.Sphere(promien),
    position: new CANNON.Vec3(pozycjaStartowa.x, pozycjaStartowa.y, pozycjaStartowa.z),
    linearDamping: 0.2,
    angularDamping: 0.3
  })
  swiatFizyczny.addBody(cialoKuli)

  kula.userData.cialo = cialoKuli
  kula.userData.pozycjaStartowa = pozycjaStartowa.clone()
  kula.userData.kolor = k.kolorNazwa
  kula.userData.rozmiar = k.rozmiarNazwa
  kula.userData.promien = promien
  kula.userData.czasNaPodlodze = 0
  kula.userData.czasWZlymPojemniku = 0
  kula.userData.zaliczona = false
  kula.userData.upuszczenieZliczone = false
  obiektyKul.push(kula)
})

function przywrocKuleNaStol(kula) {
  const cialo = kula.userData.cialo
  const start = kula.userData.pozycjaStartowa

  cialo.type = CANNON.Body.DYNAMIC
  cialo.velocity.set(0, 0, 0)
  cialo.angularVelocity.set(0, 0, 0)
  cialo.position.set(start.x, start.y, start.z)
  cialo.quaternion.set(0, 0, 0, 1)
  cialo.wakeUp()

  kula.position.copy(start)
  kula.quaternion.set(0, 0, 0, 1)
  kula.userData.czasNaPodlodze = 0
  kula.userData.czasWZlymPojemniku = 0
  kula.userData.zaliczona = false
  kula.userData.upuszczenieZliczone = false

  const czyWskazywana =
    kontroler0.userData.wskazywany === kula || kontroler1.userData.wskazywany === kula
  kula.material.emissive.setHex(czyWskazywana ? 0x333333 : 0x000000)
}

function zresetujEmisjePojemnikow() {
  obiektyPojemnikow.forEach((p) => {
    p.userData.material.emissive.setHex(0x000000)
  })
}

function rozpocznijNowaGre() {
  liczbaBledow = 0
  liczbaUpuszczen = 0
  czasRozgrywki = 0
  czyNowyRekord = false
  stanGry = STAN_GRY.GRA

  menuGrupa.visible = false
  zresetujEmisjePojemnikow()
  obiektyKul.forEach((kula) => przywrocKuleNaStol(kula))
  aktualizujHUD()
}

function wrocDoMenu() {
  if (kontroler0.userData.trzymany) kontroler0.userData.trzymany = null
  if (kontroler1.userData.trzymany) kontroler1.userData.trzymany = null

  stanGry = STAN_GRY.MENU
  zresetujEmisjePojemnikow()
  obiektyKul.forEach((kula) => przywrocKuleNaStol(kula))
  odswiezTloMenu()
  menuGrupa.visible = true
  aktualizujHUD()
}

function wyjdzZGry() {
  const sesjaVR = renderer.xr.getSession()
  if (sesjaVR) {
    sesjaVR.end()
  }
  wrocDoMenu()
}

// --- UNIKANIE WCHODZENIA TRZYMANEJ KULI W STÓŁ, PODŁOGĘ I POJEMNIKI ---
function wypchnijKuleZProstopadloscianu(pos, r, minX, maxX, minY, maxY, minZ, maxZ) {
  const najblizszyX = Math.max(minX, Math.min(pos.x, maxX))
  const najblizszyY = Math.max(minY, Math.min(pos.y, maxY))
  const najblizszyZ = Math.max(minZ, Math.min(pos.z, maxZ))

  const dx = pos.x - najblizszyX
  const dy = pos.y - najblizszyY
  const dz = pos.z - najblizszyZ
  const dystansKw = dx * dx + dy * dy + dz * dz

  if (dystansKw >= r * r) return

  if (dystansKw > 1e-8) {
    const dystans = Math.sqrt(dystansKw)
    const penetracja = r - dystans
    pos.x += (dx / dystans) * penetracja
    pos.y += (dy / dystans) * penetracja
    pos.z += (dz / dystans) * penetracja
  } else {
    const penGora = maxY - pos.y + r
    const penLewo = pos.x - minX + r
    const penPrawo = maxX - pos.x + r
    const penPrzod = maxZ - pos.z + r
    const penTyl = pos.z - minZ + r

    const minPen = Math.min(penGora, penLewo, penPrawo, penPrzod, penTyl)
    if (minPen === penGora) pos.y = maxY + r
    else if (minPen === penLewo) pos.x = minX - r
    else if (minPen === penPrawo) pos.x = maxX + r
    else if (minPen === penPrzod) pos.z = maxZ + r
    else pos.z = minZ - r
  }
}

function ograniczPozycjeTrzymanejKuli(kula, docelowaPozycja) {
  const r = kula.userData.promien

  if (docelowaPozycja.y < r) {
    docelowaPozycja.y = r
  }

  const stolMinX = STOL_POZYCJA.x - STOL_WYMIARY.szer / 2
  const stolMaxX = STOL_POZYCJA.x + STOL_WYMIARY.szer / 2
  const stolMinY = STOL_POZYCJA.y - STOL_WYMIARY.wys / 2
  const stolMaxY = STOL_POZYCJA.y + STOL_WYMIARY.wys / 2
  const stolMinZ = STOL_POZYCJA.z - STOL_WYMIARY.gleb / 2
  const stolMaxZ = STOL_POZYCJA.z + STOL_WYMIARY.gleb / 2

  wypchnijKuleZProstopadloscianu(
    docelowaPozycja,
    r,
    stolMinX,
    stolMaxX,
    stolMinY,
    stolMaxY,
    stolMinZ,
    stolMaxZ
  )

  for (const pojemnik of obiektyPojemnikow) {
    const w = pojemnik.userData.wymiary
    const px = pojemnik.position.x
    const py = pojemnik.position.y
    const pz = pojemnik.position.z
    const g = w.grubosc

    wypchnijKuleZProstopadloscianu(
      docelowaPozycja,
      r,
      px - w.szer / 2,
      px + w.szer / 2,
      py,
      py + g,
      pz - w.gleb / 2,
      pz + w.gleb / 2
    )

    wypchnijKuleZProstopadloscianu(
      docelowaPozycja,
      r,
      px - w.szer / 2,
      px + w.szer / 2,
      py + g,
      py + w.wys,
      pz + w.gleb / 2 - g,
      pz + w.gleb / 2
    )
    wypchnijKuleZProstopadloscianu(
      docelowaPozycja,
      r,
      px - w.szer / 2,
      px + w.szer / 2,
      py + g,
      py + w.wys,
      pz - w.gleb / 2,
      pz - w.gleb / 2 + g
    )

    wypchnijKuleZProstopadloscianu(
      docelowaPozycja,
      r,
      px - w.szer / 2,
      px - w.szer / 2 + g,
      py + g,
      py + w.wys,
      pz - w.gleb / 2 + g,
      pz + w.gleb / 2 - g
    )
    wypchnijKuleZProstopadloscianu(
      docelowaPozycja,
      r,
      px + w.szer / 2 - g,
      px + w.szer / 2,
      py + g,
      py + w.wys,
      pz - w.gleb / 2 + g,
      pz + w.gleb / 2 - g
    )
  }

  for (const innaKula of obiektyKul) {
    if (innaKula === kula) continue
    const minDystans = r + innaKula.userData.promien
    const dx = docelowaPozycja.x - innaKula.position.x
    const dy = docelowaPozycja.y - innaKula.position.y
    const dz = docelowaPozycja.z - innaKula.position.z
    const distKw = dx * dx + dy * dy + dz * dz

    if (distKw < minDystans * minDystans && distKw > 1e-8) {
      const dist = Math.sqrt(distKw)
      const korekta = minDystans - dist
      docelowaPozycja.x += (dx / dist) * korekta
      docelowaPozycja.y += (dy / dist) * korekta
      docelowaPozycja.z += (dz / dist) * korekta
    }
  }
}

// --- KONTROLERY WEBXR + WSKAZYWANIE + CHWYTANIE Z FIZYKĄ ---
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

// 2-krotne zamiganie pojedynczego pojemnika oraz 2 impulsy wibracji kontrolerów
function sygnalizujPoprawneOdlozenie(pojemnik) {
  const mat = pojemnik.userData.material
  const czasyMigniec = [0, 160]

  czasyMigniec.forEach((opoznienie) => {
    setTimeout(() => {
      if (stanGry !== STAN_GRY.GRA) return
      mat.emissive.setHex(0x88ff88)
      zawibruj(kontroler0, 0.7, 75)
      zawibruj(kontroler1, 0.7, 75)

      setTimeout(() => {
        if (stanGry === STAN_GRY.GRA) {
          mat.emissive.setHex(0x000000)
        }
      }, 90)
    }, opoznienie)
  })
}

const roboczyWektorSwiata = new THREE.Vector3()
const roboczyKwaternionSwiata = new THREE.Quaternion()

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
  kontroler.userData.wskazywanyPrzycisk = null
  kontroler.userData.trzymany = null
  kontroler.userData.spustWcisniety = false
  kontroler.userData.lokalnePrzesuniecieChwytu = new THREE.Vector3()
  kontroler.userData.poprzedniaPozycja = new THREE.Vector3()
  kontroler.userData.predkoscKontrolera = new THREE.Vector3()

  kontroler.addEventListener('selectstart', () => {
    kontroler.userData.spustWcisniety = true
    materialLinii.color.setHex(kolorAktywnyLinii)

    if (stanGry === STAN_GRY.MENU && kontroler.userData.wskazywanyPrzycisk) {
      zawibruj(kontroler, 0.5, 45)
      kontroler.userData.wskazywanyPrzycisk.userData.akcja()
      return
    }

    if (
      (stanGry === STAN_GRY.WYGRANA || stanGry === STAN_GRY.PRZEGRANA) &&
      kontroler0.userData.spustWcisniety &&
      kontroler1.userData.spustWcisniety
    ) {
      wrocDoMenu()
    }
  })

  kontroler.addEventListener('selectend', () => {
    kontroler.userData.spustWcisniety = false
    materialLinii.color.setHex(kolorDomyslnyLinii)
  })

  kontroler.addEventListener('squeezestart', () => {
    if (stanGry !== STAN_GRY.GRA || kontroler.userData.trzymany !== null) return

    const obiekt = kontroler.userData.wskazywany
    if (obiekt !== null && !obiekt.userData.zaliczona) {
      const drugiKontroler = kontroler === kontroler0 ? kontroler1 : kontroler0
      if (drugiKontroler.userData.trzymany === obiekt) {
        drugiKontroler.userData.trzymany = null
      }

      const cialo = obiekt.userData.cialo
      cialo.type = CANNON.Body.KINEMATIC
      cialo.velocity.set(0, 0, 0)
      cialo.angularVelocity.set(0, 0, 0)

      obiekt.userData.czasNaPodlodze = 0
      obiekt.userData.czasWZlymPojemniku = 0
      obiekt.userData.upuszczenieZliczone = false

      kontroler.updateMatrixWorld(true)
      kontroler.userData.lokalnePrzesuniecieChwytu
        .copy(obiekt.position)
        .applyMatrix4(kontroler.matrixWorld.clone().invert())

      kontroler.userData.trzymany = obiekt

      zawibruj(kontroler, 0.5, 50)
      obiekt.material.emissive.setHex(0x665500)
    }
  })

  kontroler.addEventListener('squeezeend', () => {
    const obiekt = kontroler.userData.trzymany
    if (obiekt !== null) {
      kontroler.userData.trzymany = null

      const cialo = obiekt.userData.cialo
      cialo.position.set(obiekt.position.x, obiekt.position.y, obiekt.position.z)
      cialo.type = CANNON.Body.DYNAMIC
      cialo.wakeUp()

      const v = kontroler.userData.predkoscKontrolera
      cialo.velocity.set(v.x, v.y, v.z)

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

// --- WALIDACJA POJEMNIKÓW, ZWYCIĘSTWA ORAZ UPUSZCZEŃ NA PODŁOGĘ ---
const CZAS_POWROTU_ZE_ZLEGO_POJEMNIKA = 3.0
const CZAS_POWROTU_Z_PODLOGI = 5.0

function sprawdzWarunekZwyciestwa() {
  const wszystkieZaliczone = obiektyKul.every((kula) => kula.userData.zaliczona)
  if (wszystkieZaliczone && stanGry === STAN_GRY.GRA) {
    stanGry = STAN_GRY.WYGRANA
    czyNowyRekord = zapiszJesliRekord()
    zawibruj(kontroler0, 0.9, 250)
    zawibruj(kontroler1, 0.9, 250)
    aktualizujHUD()
  }
}

function sprawdzWalidacjeKul(dt) {
  if (stanGry !== STAN_GRY.GRA) return

  obiektyKul.forEach((kula) => {
    if (kontroler0.userData.trzymany === kula || kontroler1.userData.trzymany === kula) {
      kula.userData.czasNaPodlodze = 0
      kula.userData.czasWZlymPojemniku = 0
      return
    }

    const pos = kula.position
    const r = kula.userData.promien
    const cialo = kula.userData.cialo

    // Jeśli kula jest już zaliczona, pozwól jej swobodnie opaść na dno i dopiero wtedy ją zamróź
    if (kula.userData.zaliczona) {
      if (cialo.type !== CANNON.Body.STATIC && cialo.velocity.lengthSquared() < 0.01) {
        cialo.velocity.set(0, 0, 0)
        cialo.angularVelocity.set(0, 0, 0)
        cialo.type = CANNON.Body.STATIC
        cialo.updateMassProperties()
      }
      return
    }

    // 1. Sprawdzenie, czy kula znajduje się wewnątrz któregoś z pojemników
    for (const pojemnik of obiektyPojemnikow) {
      const w = pojemnik.userData.wymiary
      const polSzerWew = w.szer / 2 - w.grubosc
      const polGlebWew = w.gleb / 2 - w.grubosc
      const dnoY = pojemnik.position.y + w.grubosc
      // Kula musi faktycznie wpaść do wnętrza pudełka (poniżej górnej krawędzi ścianek)
      const goraY = pojemnik.position.y + w.wys - r * 0.3

      const wewnatrzX = Math.abs(pos.x - pojemnik.position.x) <= polSzerWew
      const wewnatrzZ = Math.abs(pos.z - pojemnik.position.z) <= polGlebWew
      const wewnatrzY = pos.y >= dnoY && pos.y <= goraY

      if (wewnatrzX && wewnatrzZ && wewnatrzY) {
        const pasujeKolor = kula.userData.kolor === pojemnik.userData.kolor
        const pasujeRozmiar = kula.userData.rozmiar === pojemnik.userData.rozmiar

        if (!pasujeKolor || !pasujeRozmiar) {
          if (kula.userData.czasWZlymPojemniku === 0) {
            zawibruj(kontroler0, 0.5, 80)
            zawibruj(kontroler1, 0.5, 80)
          }

          kula.userData.czasWZlymPojemniku += dt
          const impuls = Math.floor(kula.userData.czasWZlymPojemniku / 0.2) % 2 === 0
          kula.material.emissive.setHex(impuls ? 0xaa3300 : 0x220000)

          if (kula.userData.czasWZlymPojemniku >= CZAS_POWROTU_ZE_ZLEGO_POJEMNIKA) {
            przywrocKuleNaStol(kula)

            liczbaBledow = Math.min(MAX_BLEDOW, liczbaBledow + 1)
            if (liczbaBledow >= MAX_BLEDOW) {
              stanGry = STAN_GRY.PRZEGRANA
            }
            aktualizujHUD()
          }
        } else {
          kula.userData.zaliczona = true
          kula.userData.czasWZlymPojemniku = 0
          kula.material.emissive.setHex(0x114411)

          if (kontroler0.userData.wskazywany === kula) kontroler0.userData.wskazywany = null
          if (kontroler1.userData.wskazywany === kula) kontroler1.userData.wskazywany = null

          sygnalizujPoprawneOdlozenie(pojemnik)
          sprawdzWarunekZwyciestwa()
        }
        return
      }
    }

    if (kula.userData.czasWZlymPojemniku > 0) {
      kula.userData.czasWZlymPojemniku = 0
      kula.material.emissive.setHex(0x000000)
    }

    // 2. Sprawdzenie, czy kula spadła na podłogę (zliczanie upuszczeń + powrót po 5 s)
    if (pos.y <= r + 0.02) {
      if (!kula.userData.upuszczenieZliczone) {
        kula.userData.upuszczenieZliczone = true
        liczbaUpuszczen += 1
      }

      kula.userData.czasNaPodlodze += dt
      if (kula.userData.czasNaPodlodze >= CZAS_POWROTU_Z_PODLOGI) {
        przywrocKuleNaStol(kula)
      }
    } else {
      kula.userData.czasNaPodlodze = 0
    }
  })
}

const promien = new THREE.Raycaster()
const macierzObrotu = new THREE.Matrix4()

function aktualizujWskazywanie(kontroler) {
  if (stanGry === STAN_GRY.WYGRANA || stanGry === STAN_GRY.PRZEGRANA) {
    kontroler.userData.linia.visible = false
    return
  }

  if (stanGry === STAN_GRY.MENU) {
    kontroler.userData.linia.visible = true
    macierzObrotu.identity().extractRotation(kontroler.matrixWorld)
    promien.ray.origin.setFromMatrixPosition(kontroler.matrixWorld)
    promien.ray.direction.set(0, 0, -1).applyMatrix4(macierzObrotu)

    const trafieniaMenu = promien.intersectObjects(przyciskiMenu, false)
    const trafionyPrzycisk = trafieniaMenu.length > 0 ? trafieniaMenu[0].object : null

    kontroler.userData.wskazywanyPrzycisk = trafionyPrzycisk
    kontroler.userData.linia.scale.z =
      trafieniaMenu.length > 0 ? trafieniaMenu[0].distance : 1.5

    przyciskiMenu.forEach((btn) => {
      const najechany =
        kontroler0.userData.wskazywanyPrzycisk === btn ||
        kontroler1.userData.wskazywanyPrzycisk === btn
      if (btn.userData.najechany !== najechany) {
        btn.userData.najechany = najechany
        btn.userData.rysuj(najechany)
      }
    })
    return
  }

  if (kontroler.userData.trzymany !== null) {
    kontroler.userData.linia.visible = false
    return
  }
  kontroler.userData.linia.visible = true

  macierzObrotu.identity().extractRotation(kontroler.matrixWorld)
  promien.ray.origin.setFromMatrixPosition(kontroler.matrixWorld)
  promien.ray.direction.set(0, 0, -1).applyMatrix4(macierzObrotu)

  const dostepneKule = obiektyKul.filter((k) => !k.userData.zaliczona)
  const trafienia = promien.intersectObjects(dostepneKule, false)
  const nowyWskazywany = trafienia.length > 0 ? trafienia[0].object : null
  const poprzedniWskazywany = kontroler.userData.wskazywany

  if (poprzedniWskazywany !== nowyWskazywany) {
    if (poprzedniWskazywany !== null) {
      const drugiKontroler = kontroler === kontroler0 ? kontroler1 : kontroler0
      if (
        drugiKontroler.userData.wskazywany !== poprzedniWskazywany &&
        drugiKontroler.userData.trzymany !== poprzedniWskazywany &&
        poprzedniWskazywany.userData.czasWZlymPojemniku === 0
      ) {
        poprzedniWskazywany.material.emissive.setHex(
          poprzedniWskazywany.userData.zaliczona ? 0x114411 : 0x000000
        )
      }
    }

    if (nowyWskazywany !== null) {
      const drugiKontroler = kontroler === kontroler0 ? kontroler1 : kontroler0
      if (
        drugiKontroler.userData.trzymany !== nowyWskazywany &&
        nowyWskazywany.userData.czasWZlymPojemniku === 0
      ) {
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

// Obsługa kliknięcia myszą w menu na monitorze komputera (bez gogli)
const myszNDC = new THREE.Vector2()
window.addEventListener('pointerdown', (e) => {
  if (stanGry !== STAN_GRY.MENU || renderer.xr.isPresenting) return
  myszNDC.x = (e.clientX / window.innerWidth) * 2 - 1
  myszNDC.y = -(e.clientY / window.innerHeight) * 2 + 1
  promien.setFromCamera(myszNDC, kamera)
  const trafienia = promien.intersectObjects(przyciskiMenu, false)
  if (trafienia.length > 0) {
    trafienia[0].object.userData.akcja()
  }
})

window.addEventListener('keydown', (e) => {
  const klawisz = e.key.toLowerCase()
  if (klawisz === 'm') {
    console.log('--- STATYSTYKI RENDEROWANIA ---')
    console.log('Wywołania rysowania:', renderer.info.render.calls)
    console.log('Trójkąty:', renderer.info.render.triangles)
    console.log('Programy cieniujące:', renderer.info.programs.length)
  } else if (
    klawisz === 'r' &&
    (stanGry === STAN_GRY.WYGRANA || stanGry === STAN_GRY.PRZEGRANA)
  ) {
    wrocDoMenu()
  } else if (klawisz === 'enter' && stanGry === STAN_GRY.MENU) {
    rozpocznijNowaGre()
  }
})

let poprzedniCzas = 0

function aktualizujPredkoscKontrolera(kontroler, dt) {
  kontroler.getWorldPosition(roboczyWektorSwiata)
  if (dt > 0) {
    kontroler.userData.predkoscKontrolera
      .subVectors(roboczyWektorSwiata, kontroler.userData.poprzedniaPozycja)
      .divideScalar(dt)
  }
  kontroler.userData.poprzedniaPozycja.copy(roboczyWektorSwiata)
}

renderer.setAnimationLoop((czas) => {
  const dt = poprzedniCzas > 0 ? Math.min((czas - poprzedniCzas) / 1000, 0.05) : 1 / 72
  poprzedniCzas = czas
  const czasSek = czas / 1000

  aktualizujPredkoscKontrolera(kontroler0, dt)
  aktualizujPredkoscKontrolera(kontroler1, dt)

  // Odliczanie czasu rozgrywki
  if (stanGry === STAN_GRY.GRA) {
    czasRozgrywki += dt
  }

  // Po wygranej wszystkie 4 pojemniki migają synchronicznie co 0.5 sekundy
  if (stanGry === STAN_GRY.WYGRANA) {
    const fazaMigniecia = Math.floor(czasSek / 0.5) % 2 === 0
    const kolorEmisji = fazaMigniecia ? 0x66ff88 : 0x000000
    obiektyPojemnikow.forEach((p) => {
      p.userData.material.emissive.setHex(kolorEmisji)
    })
  }

  // Aktualizacja pozycji trzymanych kul z blokadą przenikania
  ;[kontroler0, kontroler1].forEach((kontroler) => {
    const trzymany = kontroler.userData.trzymany
    if (trzymany !== null) {
      kontroler.updateMatrixWorld(true)
      roboczyWektorSwiata
        .copy(kontroler.userData.lokalnePrzesuniecieChwytu)
        .applyMatrix4(kontroler.matrixWorld)

      ograniczPozycjeTrzymanejKuli(trzymany, roboczyWektorSwiata)

      trzymany.position.copy(roboczyWektorSwiata)
      kontroler.getWorldQuaternion(roboczyKwaternionSwiata)
      trzymany.quaternion.copy(roboczyKwaternionSwiata)

      const cialo = trzymany.userData.cialo
      cialo.position.set(roboczyWektorSwiata.x, roboczyWektorSwiata.y, roboczyWektorSwiata.z)
      cialo.quaternion.set(
        roboczyKwaternionSwiata.x,
        roboczyKwaternionSwiata.y,
        roboczyKwaternionSwiata.z,
        roboczyKwaternionSwiata.w
      )
    }
  })

  // Krok symulacji fizyki
  swiatFizyczny.step(1 / 72, dt, 3)

  // Przepisanie pozycji i obrotu z ciał dynamicznych do siatek Three.js
  obiektyKul.forEach((kula) => {
    if (kontroler0.userData.trzymany !== kula && kontroler1.userData.trzymany !== kula) {
      const cialo = kula.userData.cialo
      kula.position.set(cialo.position.x, cialo.position.y, cialo.position.z)
      kula.quaternion.set(
        cialo.quaternion.x,
        cialo.quaternion.y,
        cialo.quaternion.z,
        cialo.quaternion.w
      )
    }
  })

  sprawdzWalidacjeKul(dt)

  aktualizujWskazywanie(kontroler0)
  aktualizujWskazywanie(kontroler1)

  renderer.render(scena, kamera)
})
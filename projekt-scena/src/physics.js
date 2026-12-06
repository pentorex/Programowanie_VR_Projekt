import * as CANNON from 'https://cdn.jsdelivr.net/npm/cannon-es@0.20.0/dist/cannon-es.js'
import { STOL_WYMIARY, STOL_POZYCJA } from './config.js'

/**
 * Tworzy i konfiguruje świat fizyczny silnika cannon-es z grawitacją ziemską,
 * algorytmem SAPBroadphase oraz materiałami kontaktowymi określającymi tarcie i sprężystość.
 */
export function utworzSwiatFizyczny() {
  const swiatFizyczny = new CANNON.World()
  swiatFizyczny.gravity.set(0, -9.81, 0)
  swiatFizyczny.broadphase = new CANNON.SAPBroadphase(swiatFizyczny)
  swiatFizyczny.allowSleep = true

  const matFizycznyDomyslny = new CANNON.Material('domyslny')
  const matFizycznyKula = new CANNON.Material('kula')

  swiatFizyczny.addContactMaterial(
    new CANNON.ContactMaterial(matFizycznyKula, matFizycznyDomyslny, {
      friction: 0.4,
      restitution: 0.35
    })
  )

  swiatFizyczny.addContactMaterial(
    new CANNON.ContactMaterial(matFizycznyKula, matFizycznyKula, {
      friction: 0.3,
      restitution: 0.5
    })
  )

  return { swiatFizyczny, matFizycznyDomyslny, matFizycznyKula }
}

/**
 * Wypycha sferę o środku `pos` i promieniu `r` poza objętość wyrównanego osiowo prostopadłościanu (AABB),
 * zapobiegając przenikaniu kinematycznie trzymanej kuli przez bryły statyczne.
 */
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
    // Obsługa przypadku brzegowego, gdy środek kuli znalazł się dokładnie wewnątrz prostopadłościanu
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

/**
 * Koryguje pozycję kuli przenoszonej przez kontroler (ciało KINEMATIC),
 * wymuszając brak kolizji z podłogą, blatem stołu, ściankami pojemników oraz pozostałymi kulami.
 */
export function ograniczPozycjeTrzymanejKuli(kula, docelowaPozycja, obiektyPojemnikow, obiektyKul) {
  const r = kula.userData.promien

  if (docelowaPozycja.y < r) {
    docelowaPozycja.y = r
  }

  // Kolizja z bryłą stołu
  wypchnijKuleZProstopadloscianu(
    docelowaPozycja,
    r,
    STOL_POZYCJA.x - STOL_WYMIARY.szer / 2,
    STOL_POZYCJA.x + STOL_WYMIARY.szer / 2,
    STOL_POZYCJA.y - STOL_WYMIARY.wys / 2,
    STOL_POZYCJA.y + STOL_WYMIARY.wys / 2,
    STOL_POZYCJA.z - STOL_WYMIARY.gleb / 2,
    STOL_POZYCJA.z + STOL_WYMIARY.gleb / 2
  )

  // Kolizja z pięcioma ściankami każdego pojemnika
  for (const pojemnik of obiektyPojemnikow) {
    const w = pojemnik.userData.wymiary
    const px = pojemnik.position.x
    const py = pojemnik.position.y
    const pz = pojemnik.position.z
    const g = w.grubosc

    // Dno
    wypchnijKuleZProstopadloscianu(
      docelowaPozycja, r,
      px - w.szer / 2, px + w.szer / 2,
      py, py + g,
      pz - w.gleb / 2, pz + w.gleb / 2
    )
    // Ścianka przednia i tylna
    wypchnijKuleZProstopadloscianu(
      docelowaPozycja, r,
      px - w.szer / 2, px + w.szer / 2,
      py + g, py + w.wys,
      pz + w.gleb / 2 - g, pz + w.gleb / 2
    )
    wypchnijKuleZProstopadloscianu(
      docelowaPozycja, r,
      px - w.szer / 2, px + w.szer / 2,
      py + g, py + w.wys,
      pz - w.gleb / 2, pz - w.gleb / 2 + g
    )
    // Ścianka lewa i prawa
    wypchnijKuleZProstopadloscianu(
      docelowaPozycja, r,
      px - w.szer / 2, px - w.szer / 2 + g,
      py + g, py + w.wys,
      pz - w.gleb / 2 + g, pz + w.gleb / 2 - g
    )
    wypchnijKuleZProstopadloscianu(
      docelowaPozycja, r,
      px + w.szer / 2 - g, px + w.szer / 2,
      py + g, py + w.wys,
      pz - w.gleb / 2 + g, pz + w.gleb / 2 - g
    )
  }

  // Kolizja sfera-sfera z pozostałymi aktywnymi kulami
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
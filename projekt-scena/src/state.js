import { STAN_GRY, KLUCZ_REKORDU } from './config.js'

function wczytajRekord() {
  try {
    const surowe = localStorage.getItem(KLUCZ_REKORDU)
    return surowe ? JSON.parse(surowe) : null
  } catch {
    return null
  }
}

export const stan = {
  stanGry: STAN_GRY.MENU,
  liczbaBledow: 0,
  liczbaUpuszczen: 0,
  czasRozgrywki: 0,
  czasBonusuStopera: 0,
  czyNowyRekord: false,
  najlepszyWynik: wczytajRekord()
}

export function formatujCzas(sekundy) {
  const bezpieczne = Math.max(0, sekundy)
  const min = Math.floor(bezpieczne / 60)
  const sek = Math.floor(bezpieczne % 60)
  const dziesiate = Math.floor((bezpieczne * 10) % 10)
  return `${String(min).padStart(2, '0')}:${String(sek).padStart(2, '0')}.${dziesiate}`
}

export function sformatujTekstRekordu() {
  if (!stan.najlepszyWynik) {
    return 'Rekord: --:--.- - 0 - 0 (brak)'
  }
  return `Rekord: ${formatujCzas(stan.najlepszyWynik.czas)} - ${stan.najlepszyWynik.bledy} - ${stan.najlepszyWynik.upuszczenia}`
}

export function zapiszJesliRekord() {
  const nowy = {
    czas: Number(stan.czasRozgrywki.toFixed(1)),
    bledy: stan.liczbaBledow,
    upuszczenia: stan.liczbaUpuszczen
  }

  const najlepszy = stan.najlepszyWynik
  const czyLepszy =
    !najlepszy ||
    nowy.bledy < najlepszy.bledy ||
    (nowy.bledy === najlepszy.bledy && nowy.upuszczenia < najlepszy.upuszczenia) ||
    (nowy.bledy === najlepszy.bledy &&
      nowy.upuszczenia === najlepszy.upuszczenia &&
      nowy.czas < najlepszy.czas)

  if (czyLepszy) {
    stan.najlepszyWynik = nowy
    try {
      localStorage.setItem(KLUCZ_REKORDU, JSON.stringify(stan.najlepszyWynik))
    } catch {
    }
    return true
  }
  return false
}
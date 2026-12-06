import { STAN_GRY, POZIOM_TRUDNOSCI, KLUCZ_REKORDU } from './config.js'

/**
 * Odczytuje zapisane rekordy dla poszczególnych poziomów trudności z localStorage.
 */
function wczytajRekordy() {
  try {
    const surowe = localStorage.getItem(KLUCZ_REKORDU)
    const sparsowane = surowe ? JSON.parse(surowe) : null
    return {
      [POZIOM_TRUDNOSCI.LATWY]: sparsowane?.[POZIOM_TRUDNOSCI.LATWY] ?? null,
      [POZIOM_TRUDNOSCI.TRUDNY]: sparsowane?.[POZIOM_TRUDNOSCI.TRUDNY] ?? null
    }
  } catch {
    return {
      [POZIOM_TRUDNOSCI.LATWY]: null,
      [POZIOM_TRUDNOSCI.TRUDNY]: null
    }
  }
}

/**
 * Centralny obiekt przechowujący bieżący stan aplikacji, statystyki rundy oraz rekordy.
 */
export const stan = {
  stanGry: STAN_GRY.MENU,
  poziomTrudnosci: POZIOM_TRUDNOSCI.LATWY,
  liczbaBledow: 0,
  liczbaUpuszczen: 0,
  czasRozgrywki: 0,
  pozostalyCzas: null,
  czasBonusuStopera: 0,
  czasKaryStopera: 0,
  czyNowyRekord: false,
  powodPrzegranej: 'bledy',
  najlepszeWyniki: wczytajRekordy()
}

/**
 * Formatuje wartość czasu w sekundach do postaci `MM:SS.d` (z dokładnością do dziesiątych części sekundy).
 * @param {number} sekundy - Czas w sekundach.
 * @returns {string} Sformatowany ciąg znaków.
 */
export function formatujCzas(sekundy) {
  const bezpieczne = Math.max(0, sekundy)
  const min = Math.floor(bezpieczne / 60)
  const sek = Math.floor(bezpieczne % 60)
  const dziesiate = Math.floor((bezpieczne * 10) % 10)
  return `${String(min).padStart(2, '0')}:${String(sek).padStart(2, '0')}.${dziesiate}`
}

/**
 * Tworzy czytelną etykietę najlepszego wyniku dla zadanego poziomu trudności.
 * @param {string} poziom - Identyfikator poziomu z obiektu `POZIOM_TRUDNOSCI`.
 * @returns {string} Tekst podsumowujący rekord (`czas - błędy - upuszczenia`).
 */
export function sformatujTekstRekordu(poziom) {
  const etykieta = poziom === POZIOM_TRUDNOSCI.LATWY ? 'Rekord (Łatwy)' : 'Rekord (Trudny)'
  const wynik = stan.najlepszeWyniki[poziom]
  if (!wynik) {
    return `${etykieta}: --:--.- - 0 - 0 (brak)`
  }
  return `${etykieta}: ${formatujCzas(wynik.czas)} - ${wynik.bledy} - ${wynik.upuszczenia}`
}

/**
 * Porównuje wynik zakończonej rundy z dotychczasowym rekordem poziomu
 * (według kolejności kryteriów: mniej błędów -> mniej upuszczeń -> krótszy czas)
 * i zapisuje nowy rekord w localStorage.
 * @returns {boolean} Wartość true, jeśli ustanowiono nowy rekord.
 */
export function zapiszJesliRekord() {
  const poziom = stan.poziomTrudnosci
  const nowy = {
    czas: Number(stan.czasRozgrywki.toFixed(1)),
    bledy: stan.liczbaBledow,
    upuszczenia: stan.liczbaUpuszczen
  }

  const najlepszy = stan.najlepszeWyniki[poziom]
  const czyLepszy =
    !najlepszy ||
    nowy.bledy < najlepszy.bledy ||
    (nowy.bledy === najlepszy.bledy && nowy.upuszczenia < najlepszy.upuszczenia) ||
    (nowy.bledy === najlepszy.bledy &&
      nowy.upuszczenia === najlepszy.upuszczenia &&
      nowy.czas < najlepszy.czas)

  if (czyLepszy) {
    stan.najlepszeWyniki[poziom] = nowy
    try {
      localStorage.setItem(KLUCZ_REKORDU, JSON.stringify(stan.najlepszeWyniki))
    } catch {
      // Celowe pominięcie błędu przy zablokowanym magazynie przeglądarki
    }
    return true
  }
  return false
}
# Weryfikacja HA Presence Ledger 0.2.3

Nowsze wymagania ograniczają integrację do pracy i opieki. Historyczna specyfikacja opisuje również funkcje usunięte z aktualnej wersji.

## Testy lokalne

W wersji 0.2.3 test przeglądarkowy dodatkowo przekazuje dane z karty do silnika Python przez `tests/day_bridge.py`. Każde żądanie ponownie otwiera tę samą tymczasową bazę SQLite. Sprawdzane są nadgodziny, praca zdalna, inne godziny, ich kolory i zastępowanie korekty. Test obejmuje też korekty z listy Historii, obsługę starszego serwera bez funkcji korekt i zapis pustego dnia po porzuceniu podglądu. Połączenie WebSocket rzeczywistego serwera wymaga osobnej próby.

- Python i SQLite w katalogu tymczasowym. Sprawdzenie migracji schematu 1 → 2 obejmuje wizyty otwarte i zakończone, zachowanie danych pracy i opieki, pustą konfigurację, ponowny start i wycofanie zmian przy błędnej konfiguracji.
- Korekty pracy. Testy obejmują nadgodziny, inne godziny, zmianę nocną, pracę zdalną, zachowanie oryginalnego pomiaru, odrzucanie niepoprawnych danych i konfliktów zapisu.
- Edge z Playwright i symulowanym hostem HA. Testy obejmują cztery zakładki panelu, cztery widoki karty, wybór żółtego dnia, minimalny formularz, filtr historii, ustawienia opieki i rejestrację karty.

## Pozostałe próby

Test `tests/ha_smoke.py` wymaga środowiska Home Assistant. Workflow `.github/workflows/test.yml` obejmuje test w kontenerze HA oraz sprawdzenie HACS. Testy lokalne nie potwierdzają działania na rzeczywistym serwerze. Przed aktualizacją wykonaj kopię zapasową. Na kopii instalacji sprawdź migrację, konfigurację osób, przywracanie danych i odczyty trackerów po restarcie.

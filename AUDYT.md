# Audyt wymagań z sekcji 14 · wydanie testowe 0.1.3

## Wyniki lokalne

Wersja 0.1.3 obejmuje też próby wspólnego wykazu, 18/20 dni dziecka, zamknięcia placówki, miesięcznych sald niezależnych osób, soboty, trwającej zmiany, utraty świeżości raportów i dzielenia pobytu w domu o północy. W Edge sprawdzono 3 poziomy, 4 motywy oraz ukrywanie grafiku dla domu. Zalecana próba w HA obejmuje dodatkowo sprawdzenie opcji Konfiguruj, świeżości aktualizacji person.* oraz raportu po zakończeniu zmiany.


Python 3.12.16 wykonał 36 testów jednostkowe i integracyjne silnika z rzeczywistymi plikami SQLite w katalogu tymczasowym. Node.js sprawdził składnię modułu. Test Playwright w Edge używał odpowiedzi wygenerowanej przez silnik i symulacji interfejsu HA. Nie jest to test połączenia z działającym serwerem.

| Obszar | Co sprawdzono lokalnie | Co pozostaje |
| --- | --- | --- |
| Konfiguracja | Odrzucenie złych parametrów, rozdzielenie grafików, zapis i ponowne otwarcie ustawień, konflikt trackerów | Wybór encji i stref, ponowienie konfiguracji, dodanie kilku osób w Config Flow HA |
| Historia | Stabilizacja, krótki skok, wejście, wyjście, utrata źródła i strefy, restart, retencja, rollback, korekta, usuwanie | Restart rzeczywistego HA, zmiana nazwy strefy przez UI i kontrola kopii |
| Praca | Wszystkie sześć przykładów specyfikacji, sumowanie i przecięcia, urlop, wyjątek, zatwierdzenie, bilans i zmiany czasu | Długookresowy test przenoszenia po retencji i planów nocnych |
| Opieka | 07:18–15:42 daje 504 minuty, ten sam lub drugi opiekun, przejazd, powrót, wspólna wizyta, nieobecność i usunięcie | Ręczna zmiana opiekuna i korekta obu godzin na serwerze |
| Frontend | Nawigacja 12 zakładek i 6 widoków, kliknięcie dnia, zmiana tolerancji, przesłanie edycji, zdarzenie edytora | Motywy HA, urządzenia mobilne, uprawnienia, pobranie CSV z przeglądarki HA |
| Dystrybucja | Składnia Python i JS oraz parsowanie JSON | HA Core, HACS, walidacja workflow na GitHub i logi |

Pomiar rozmiaru dla 8760 symulowanych pobytów z indeksami wyniósł 1 708 032 B. Jest to przykład z krótkimi nazwami i pustymi notatkami. Nie prognozuje zużycia procesora ani rozmiaru kopii zapasowych. Jeden tysiąc identycznych obserwacji w teście stabilizacji spowodował wstawienie jednego pobytu.

## Próba przed wydaniem

1. Na odizolowanej kopii HA dodaj dwie testowe osoby, strefę biura i strefę opieki. Wykonaj instalację lokalną z README. Sprawdź log przy starcie i dostępność panelu. Spróbuj odczytu z konta bez praw administratora, które powinno otrzymać odmowę.
2. Ustaw stabilizację 15 s i pojedynczą encję testową. Zmień jej stan w narzędziach deweloperskich z not_home na nazwę biura, odczekaj 30 s, sprawdź jeden pobyt. Powtórz odczyty, podaj unavailable i uruchom ponownie HA. Zweryfikuj brak wymyślonego końca i obecność wpisu do korekty.
3. Porównaj zmianę 06–14 oraz 08–16 z planem 07–15. Wprowadź wyjątek, zmień status i przywróć automatyczny wynik. Dodaj wizyty opiekunów, popraw odbiór i sprawdź tę samą wartość na karcie. Sprawdź CSV w arkuszu, odtworzenie bazy z kopii oraz czyszczenie wyłącznie na danych testowych.
4. Uruchom testy GitHub Actions. Po usunięciu błędów sprawdź pobranie z repozytorium niestandardowego HACS i aktualizację po zmianie wersji. Potwierdź zgodność plików i brak wyjątków w logach. Zapisz wersje HA, HACS i przeglądarki przed określeniem wydania jako stabilne.

## Struktura repozytorium

| Katalog | Pliki |
| --- | --- |
| główny | README.md, SPECYFIKACJA_DLA_AGENTA.md, INSTRUKCJA_DLA_AGENTA.md, AUDYT.md, CHANGELOG.md, LICENSE, .gitignore, hacs.json |
| .github/workflows | test.yml |
| custom_components/presence_ledger | __init__.py, binary_sensor.py, config_flow.py, const.py, coordinator.py, models.py, reports.py, storage.py, manifest.json, services.yaml, strings.json, ledger.js |
| custom_components/presence_ledger/translations | pl.json, en.json |
| tests | test_ledger.py, fixture.py, frontend.cjs, ha_smoke.py |

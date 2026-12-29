# HA Presence Ledger

**0.2.3 · Home Assistant · praca i opieka**

> **Przed aktualizacją wykonaj kopię zapasową Home Assistant obejmującą konfigurację i bazę `/config/.storage/presence_ledger.sqlite`.** Przy aktualizacji z wersji starszej niż 0.2.0 integracja trwale usuwa z własnej bazy zwykłe pobyty (typ `other`), także otwarte, oraz przypisania takich stref. Usunięcie nie dotyczy stref ani encji w samym Home Assistant. Przywrócenie usuniętej historii wymaga wcześniejszej kopii.

Migracja zachowuje pracę, opiekę i ich korekty. Usuwa profile służące wyłącznie do zwykłych pobytów. Jeżeli taki profil ma wcześniejszą historię pracy lub opieki, pozostaje wyłączony do ponownego przypisania stref. Gdy nie zostaje żadna osoba, można dodać nową w Ustawieniach. Wersje sprzed 0.2.0 nie obsługują nowego schematu bazy.

## Korzystanie

- **Pulpit** pokazuje frekwencję i rozliczenie każdej osoby. Kliknij osobę, aby rozwinąć kalendarz. Strzałki zmieniają miesiąc.
- **Kalendarz** pokazuje na zielono pełną obecność, na żółto dzień niepełny lub trwający, na czerwono nieobecność. Praca zdalna jest fioletowa, przesunięta pełna zmiana niebieska, a nadgodziny jaskrawozielone. Dni wolne pozostają bez koloru.
- **Historia** łączy pracę, opiekę, korekty i pobyty. Zaznacz **Do sprawdzenia**, aby zobaczyć tylko pozycje wymagające uwagi. Lista **Zmień status** zawiera także **Inne godziny pracy** (od i do), **Praca zdalna** (bez godzin) i **Nadgodziny** (dodatkowy czas). Po wybraniu korekty kliknij **Zapisz**. Wybór daty pokazuje pojedynczy dzień, także wolny. Okres można zmienić na tydzień, miesiąc lub zakres Od–Do. Wybierz **Zmień status** → **Byłem w pracy**, **Urlop** albo **Wolne/Święto**. Nazwa „Urlop” obejmuje też automatycznie wykrytą nieobecność w pracy. Zmiana etykiety nie zmienia rozliczenia. W sekcji **Pobyty** usuń pojedynczy wpis lub wszystkie pobyty wskazanej osoby w Domu (także poza filtrem dat). Usunięcie pomiarów może zmienić wyliczenia. Aktywna strefa będzie nadal rejestrować pobyty.
- Przy opiece przejdź do właściwego dnia w kalendarzu.
- **Ustawienia** zawierają osoby, strefy, grafik i reguły opieki. Opcje wyglądu oraz ustawienia zaawansowane są zwinięte.

## Szybka edycja

W minionym dniu pracy żółty status wybrany kliknięciem jest podglądem. Wybierz **Edytuj**, wskaż powód korekty i kliknij **Zapisz**. Przejście do innej daty lub anulowanie niezapisanego żółtego podglądu ustawia **Wolne/Święto** (puste pole). Wcześniej zatwierdzona korekta pozostaje chroniona. Kolejne kliknięcie tej samej daty przechodzi do następnego statusu. Pierwsze wybranie już żółtego dnia pracy pokazuje **Edytuj** bez zmiany odczytu. Jeśli dzień ma zapisaną korektę, zmiana na zwykłą obecność, nieobecność lub dzień wolny jest tylko podglądem z przerywanym obrysem. Kliknij **Zapisz**, aby zastąpić korektę, lub **Anuluj**, aby ją zachować. Pozostałe oznaczenia zapisują się automatycznie. Przy wyłączonym szybkim oznaczaniu kliknięcie jedynie wybiera datę.

- **Nadgodziny** – podaj dodatkowy czas, np. `01:30`. Zaliczymy normę z grafiku i wskazane 90 minut. Korekta zastępuje wcześniejszy wynik dnia, więc kolejne zapisy nie sumują się.
- **Inne godziny pracy** – podaj początek i koniec pracy. Koniec wcześniejszy niż początek oznacza pracę przez północ. Wpis ręczny liczy się co do minuty. Przy normie 8 h wpis 7 h 59 min jest żółty, 8 h niebieski, a 8 h 1 min jaskrawozielony. Tolerancja dotyczy pomiarów automatycznych.
- **Praca zdalna** – bez godzin. Dzień liczy się do frekwencji, zaliczamy normę bez nadgodzin.

Pomiary źródłowe pozostają w bazie. Żadna z tych opcji nie wymaga wpisywania powodu. Dziecko nie ma formularza rozliczania pracy.

## Zasady rozliczenia

Pełne dni nieobecności są liczone osobno od brakujących godzin. Przykładowy wynik to „Urlop 2 dni i 3h”. Bez pełnego dnia wynik brzmi „Do odrobienia 3h”. Nadgodziny są niebieskie. Przy zerowym saldzie bez nieobecności pole pozostaje puste.

Grafik, tolerancja i miesięczne saldo są osobne dla każdej osoby. Wyjście i powrót w czasie zmiany nie zmniejszają normy, jeśli początek i koniec pobytu obejmują zmianę z uwzględnieniem tolerancji, a powrót nastąpił przed jej końcem. Czas lokalny jest liczony w strefie Europe/Warsaw.

Nieobecność bez wizyty jest wyliczana po zakończeniu planowanej zmiany lub okna odbioru dziecka. Nie powstaje automatyczny rekord nieobecności. Brak danych, także podczas awarii lokalizacji, może dać czerwony dzień. Weryfikuj wyniki przed ich użyciem. Opieka jest wnioskowana z pobytów opiekunów, nie wymaga trackera dziecka. Monitoruj wyłącznie osoby, których obecność możesz ewidencjonować.

## Instalacja na kopii HA

1. Wykonaj kopię zapasową. Do katalogu konfiguracji skopiuj cały folder `custom_components/presence_ledger`. Plik manifestu musi znaleźć się w `/config/custom_components/presence_ledger/manifest.json`. Nie kopiuj katalogu głównego projektu do `custom_components`.
2. Uruchom ponownie Home Assistant. Jako administrator wybierz **Ustawienia → Urządzenia i usługi → Dodaj integrację → HA Presence Ledger**.
3. Wybierz osoby oraz retencję. Dla każdej osoby wybierz strefy i ewentualne trackery. Bez wyboru trackera źródłem jest sama encja osoby. Każdej strefie przypisz typ. Jedna instancja obsługuje wszystkich.
4. Odśwież przeglądarkę. Otwórz **HA Presence Ledger → Ustawienia**. Rozwiń osobę. Wprowadź godziny w formacie `07:00-15:00`. Puste pole oznacza dzień bez planu. Grafik początkowy to 07–15 od poniedziałku do piątku. Zapisz każdą sekcję osobno.
5. Wybierz **Dodaj dziecko bez trackera**, wpisz imię, wybierz strefę i opiekunów, a następnie zapisz. Panel przypisze opiekunom strefę opieki, jeśli nie jest używana do pracy. Domyślne dni i godziny można zmienić w rozwijanej sekcji.
6. Integracja ładuje moduł karty razem z interfejsem HA. Odśwież przeglądarkę po restarcie. Jeśli karta nadal jest niedostępna, dodaj lub zaktualizuj jeden zasób dashboardu typu **Moduł JavaScript** pod adresem `/presence_ledger_assets/ledger.js?v=0.2.3` w **Ustawienia → Pulpity → ⋮ → Zasoby**. Widoczność menu może wymagać zaawansowanego trybu profilu. Odśwież stronę, wybierz **Dodaj kartę → HA Presence Ledger**. Zasób dodaje się raz. Ten sam moduł obsługuje panel i kartę.

Panel i karta wymagają konta administratora. Nie nadawaj tego uprawnienia wyłącznie w celu pokazania karty na wspólnym tablecie. Sensor zbiorczy sygnalizuje niedostępne źródło lub strefę bez nazw osób.

## Instalacja HACS po publikacji

W HACS otwórz menu repozytoriów niestandardowych. Wklej [adres repozytorium](https://github.com/home409ca/HA_Presence_Ledger), wybierz kategorię **Integration**, dodaj i pobierz wydanie. Następnie wykonaj kroki 2–6. Karta jest dostarczana w katalogu integracji i korzysta z tego samego modułu co panel. Nie ma oddzielnego repozytorium karty.

## Karta

W edytorze wybierz Pulpit, Listę osób, Kalendarz lub Historię. Dla Listy osób zaznacz osoby do wyświetlenia. Nagłówek, wybór zakresu, zakładki i przycisk odświeżania są opcjonalne.

```yaml
type: custom:presence-ledger-card
view: list
people: [person.anna, person.wojtek]
title: Praca
```

Stare karty podsumowań przechodzą do Pulpitu. Wcześniejsze karty sprawdzania wpisów otwierają Historię.

## Testy

```sh
python -m unittest discover -s tests
node --check custom_components/presence_ledger/ledger.js
npm install --no-save playwright
npx playwright install chromium
python tests/fixture.py > fixture.json
node tests/frontend.cjs fixture.json
```

Testy serwera i HACS opisuje [AUDYT.md](AUDYT.md).

## Dokumentacja źródłowa

[Config Flow](https://developers.home-assistant.io/docs/config_entries_config_flow_handler/) · [Nasłuchiwanie zmian stanów](https://developers.home-assistant.io/blog/2024/04/13/deprecate_async_track_state_change/) · [Zasoby statyczne](https://developers.home-assistant.io/blog/2024/06/18/async_register_static_paths/) · [WebSocket](https://developers.home-assistant.io/docs/frontend/extending/websocket-api/) · [Karty](https://developers.home-assistant.io/docs/frontend/custom-ui/custom-card/) · [HACS](https://www.hacs.xyz/docs/publish/integration/)

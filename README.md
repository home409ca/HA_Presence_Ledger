# HA Presence Ledger

**0.1.7 · wersja testowa** · Home Assistant · lokalna ewidencja obecności

Integracja zapisuje potwierdzone pobyty w strefach HA i szacuje czas pracy oraz opieki. Nie wylicza wynagrodzeń. Wyniki oparte na lokalizacji wymagają sprawdzenia. Włącz monitorowanie tylko dla osób, których obecność możesz ewidencjonować.

**Stan weryfikacji.** Testy lokalne objęły silnik, bazę i widoki w przeglądarce z symulowanym hostem. Instalacja HACS, prawdziwy Config Flow, panel w frontendzie HA i logi serwera wymagają próby na osobnej instancji. Zobacz [audyt](AUDYT.md).

## Lista osób

W edytorze karty wybierz **Widok → Lista osób** i zaznacz osoby. Kliknięcie wiersza rozwija szczegóły. Ułamek pokazuje obecność w zaplanowanych dniach miesiąca. Dni poza planem są pokazane oddzielnie. Saldo sumuje rozliczone minuty tego miesiąca bez przeniesienia. Przy zerowym saldzie bez nieobecności oraz przy braku rozliczenia pole pozostaje puste. Nadgodziny są niebieskie. Dzieci mają frekwencję bez salda godzin.

Wpisz własny nagłówek lub wyłącz go. Oddzielne opcje sterują przyciskiem Odśwież, zakładkami, wyborem zakresu i ostatnimi pobytami. W widoku listy są domyślnie ukryte. Włączenie zakresu pozwala wybrać miesiąc. Bez wyboru osób w YAML lista pokazuje wszystkich, a pusta tablica nikogo.

```yaml
type: custom:presence-ledger-card
view: list
people: [person.anna, person.wojtek]
title: Praca
```

## Obecność bez godzin

Rozwiń osobę. Strzałki zmieniają miesiąc całej karty, najdalej do bieżącego. Przycisk **Bieżący miesiąc** pozwala wrócić z dowolnego starszego miesiąca.

**Kliknięcie dnia zapisuje zmianę od razu.** Kolejne kliknięcia oznaczają obecność (zielony), niepełny dzień (żółty), nieobecność (czerwony) i dzień wolny (bez koloru). Dzień wolny można też wybrać bezpośrednio pod kalendarzem. Dla żłobka oznacza zamknięcie placówki dla wybranego dziecka. Dzień wolny wyłącza datę z planu. Niepełny dzień zalicza frekwencję, a jego wpływ na saldo pozostaje nierozliczony do czasu korekty. **Cofnij** przywraca stan sprzed całej serii oznaczeń.

W edytorze karty lub ustawieniach panelu wyłącz **Zmieniaj oznaczenie kliknięciem dnia**, aby kliknięcie tylko wybierało datę. **Obecność i zaliczone godziny** oraz **Szczegóły dnia i tabele** są domyślnie wyłączone. W YAML odpowiadają im `quick_marks`, `show_metrics` i `show_details`.

Zachowane są pierwotne pomiary i wcześniejsza korekta. W dniu pracy zaliczamy normę z grafiku. W dniu bez grafiku liczy się obecność, bez dopisania godzin ponad pomiar. Dla dziecka liczy się jeden dzień, bez wymyślonych godzin ani opiekunów. Nie można deklarować dni przyszłych.

## Pulpit rodzinny

Wybierz **Wszyscy** albo pojedynczą osobę. Widok **Skrót** pokazuje dni obecności w stosunku do planu całego wybranego okresu, również gdy miesiąc jeszcze trwa. Dodatkowe dni są osobno. Kliknij wiersz osoby, aby rozwinąć kalendarz pod jej nazwą. Ponowne kliknięcie zwija wiersz. Możesz rozwinąć kilka osób naraz. Po włączeniu tabel poziom **Szczegóły** pokazuje także zestawienia dzienne. Więcej → Ustawienia pozwala ustawić motyw i układ panelu na danym urządzeniu. Karta ma własny edytor. Własny układ kalendarza jest widoczny w poziomach Standard i Szczegóły.

- **Praca** – zielony oznacza pełny dzień, również poza grafikiem. Żółty oznacza pobyt trwający lub niepełny, w tym późniejsze przyjście lub wcześniejsze wyjście poza tolerancją. Czerwony oznacza nieobecność. Dni wolne, przyszłe i oczekujące na rozpoczęcie pozostają bez wypełnienia.
- **Nieobecność** – po końcu zmiany lub okna odbioru ze żłobka brak pobytu w zaplanowanym dniu oznacza nieobecność. Raport oblicza ją przy odczycie. Nie powstaje automatyczny rekord nieobecności w bazie. Ręczne korekty i deklaracje są zapisywane, by można je było odtworzyć po restarcie. Również awaria lokalizacji lub brak historii może skutkować czerwonym dniem. Użyj ręcznego oznaczenia, jeśli odczyt był błędny.
- **Rozliczenie** – pełne dni nieobecności są liczone oddzielnie od salda godzin. Dwa pełne dni dają „Nieobecność 2 dni”. Jeśli dodatkowo w innym dniu zabrakło trzech godzin, wynik to „Nieobecność 2 dni i 3h”. Bez pełnego dnia nieobecności wynik brzmi „Do odrobienia 3h”. Nadwyżka godzin kompensuje braki godzinowe, a liczba nieobecnych dni pozostaje widoczna.
- **Opieka** – do licznika wchodzi dzień z jednoznacznym przywiezieniem, także przed odbiorem. Domyślne dni planu to poniedziałek–piątek. Ustaw je w profilu dziecka. W Korektach opcja „Placówka zamknięta” wyłącza datę z planu. Brak danych nie jest nieobecnością.
- **Dom i inne miejsca** – suma za dzień z podziałem o lokalnej północy. Szczegóły pokazują wszystkie dni wybranego zakresu, a Historia także przedziały.

## Zmiana osób i stref od wersji 0.1.1

Po aktualizacji uruchom ponownie HA i odśwież przeglądarkę. Otwórz **Ustawienia → Urządzenia i usługi → HA Presence Ledger → Konfiguruj** przy istniejącym wpisie. Wybierz nową lub obecną osobę. Zaznacz wszystkie strefy, które mają pozostać monitorowane. Dla Dom (zone.home) wybierz Zwykły pobyt. Puste trackery oznaczają użycie encji osoby. Powtórz dla każdej kolejnej osoby.

Te same ustawienia są dostępne w panelu bocznym. Jeśli osoba istnieje, rozwiń jej profil. Po zapisaniu sprawdź **Pulpit → Pobyty** lub **Historia**. Wybierz Dzisiaj, Tydzień lub Miesiąc. Suma obejmuje potwierdzone odcinki i aktualny pobyt w granicach wybranego okresu. Nie obejmuje niepewnych wpisów po restarcie ani czasu sprzed rozpoczęcia monitorowania. Zmiana ustawień nie usuwa zapisanych pobytów. Pozostaw istniejącą bazę SQLite.

## Instalacja na kopii HA

1. Wykonaj kopię zapasową. Do katalogu konfiguracji skopiuj cały folder `custom_components/presence_ledger`. Plik manifestu musi znaleźć się w `/config/custom_components/presence_ledger/manifest.json`. Nie kopiuj katalogu głównego projektu do `custom_components`.
2. Uruchom ponownie Home Assistant. Jako administrator wybierz **Ustawienia → Urządzenia i usługi → Dodaj integrację → HA Presence Ledger**.
3. Wybierz osoby oraz retencję. Dla każdej osoby wybierz strefy i ewentualne trackery. Bez wyboru trackera źródłem jest sama encja osoby. Każdej strefie przypisz typ. Jedna instancja obsługuje wszystkich.
4. Odśwież przeglądarkę. Otwórz **HA Presence Ledger → Ustawienia**. Rozwiń osobę. Wprowadź godziny w formacie `07:00-15:00`. Puste pole oznacza dzień bez planu. Grafik początkowy to 07–15 od poniedziałku do piątku. Zapisz każdą sekcję osobno.
5. Przy opiece najpierw przypisz dorosłym tę samą strefę typu **Opieka**. Potem wybierz **Dodaj dziecko bez trackera**, zaznacz opiekunów, ustaw okna czasowe i zapisz.
6. Integracja ładuje moduł karty razem z interfejsem HA. Odśwież przeglądarkę po restarcie. Jeśli karta nadal jest niedostępna, dodaj lub zaktualizuj jeden zasób dashboardu typu **Moduł JavaScript** pod adresem `/presence_ledger_assets/ledger.js?v=0.1.7` w **Ustawienia → Pulpity → ⋮ → Zasoby**. Widoczność menu może wymagać zaawansowanego trybu profilu. Odśwież stronę, wybierz **Dodaj kartę → HA Presence Ledger**. Zasób dodaje się raz. Ten sam moduł obsługuje panel i kartę.

Panel i karta wymagają konta administratora. Nie nadawaj tego uprawnienia wyłącznie w celu pokazania karty na wspólnym tablecie. Sensor zbiorczy sygnalizuje niedostępne źródło lub strefę bez nazw osób.

## Instalacja HACS po publikacji

W HACS otwórz menu repozytoriów niestandardowych. Wklej [adres repozytorium](https://github.com/home409ca/HA_Presence_Ledger), wybierz kategorię **Integration**, dodaj i pobierz wydanie. Następnie wykonaj kroki 2–6. Karta jest dostarczana w katalogu integracji i korzysta z tego samego modułu co panel. Nie ma oddzielnego repozytorium karty.

## Pulpity bez edycji YAML

Edytor wizualny wybiera osobę, okres i widok startowy. Można ukryć zakładki, ostatnie pobyty i wykres. Dodając kilka kart z różnymi ustawieniami można zbudować osobne pulpity pracy i opieki. Poniżej opcjonalna konfiguracja ręczna.

```yaml
type: custom:presence-ledger-card
person: selector
view: overview
period: current_month
show_person_selector: true
show_tabs: true
show_chart: true
show_activity: false
level: brief
theme: auto
layout: simple
```

| Parametr | Wartości |
| --- | --- |
| person | `all`, `selector`, stabilny klucz np. `person.anna` lub klucz dziecka z edytora |
| view | `overview`, `calendar`, `timeline`, `report`, `family`, `review` |
| level | `brief`, `normal`, `detail` |
| theme | `auto`, `paper`, `night`, `sage` |
| layout | `simple`, `compact`, `calendar` |
| period | `current_week`, `current_month`, `today` |

**Do sprawdzenia** zbiera niepewne pobyty oraz wymagające uwagi dni. W panelu można przejść bezpośrednio do korekty. W kalendarzu kliknij dzień. W historii wybierz osobę, zakres, strefę i typ. W zakładce Korekty najpierw wybierz osobę i dzień. Puste wyjście tworzy otwarty pobyt, który zostanie porównany ze stanem HA. Przed usunięciem lub skróceniem retencji wykonaj eksport. Wybierz zakres do 367 dni, osobę i typ pliku. Dla dłuższego okresu wykonaj kilka eksportów. CSV używa UTF-8 z BOM, średnika i minut. Znaczniki czasu z przesunięciem rozróżniają czas letni i zimowy.

## Reguły i decyzje projektowe

1. SQLite działa w `/config/.storage/presence_ledger.sqlite` niezależnie od Recordera. Transakcje wykonuje executor HA. Schemat 0 → 1 tworzy tabele ustawień, pobytów i korekt dziennych. Nowszy nieznany schemat blokuje otwarcie. Obliczenia raportów odbywają się na żądanie. Baza nie zawiera współrzędnych. Nie udostępniaj jej ani eksportów w Git. Sprawdź obecność pliku w kopii konfiguracji i odtworzenie na kopii HA. Przed ręcznym kopiowaniem zatrzymaj HA.
2. Sumowane są domknięte, rozłączne fragmenty pobytów typu praca. Nakładanie kilku stref liczy się raz. Początek i koniec pozostają widoczne. Surowe minuty dotyczą zamkniętych odcinków. Otwarty lub przerwany dzień nie daje automatycznego salda.
3. Wyjście w trakcie zmiany nie zmniejsza zaliczonej normy, jeśli początek i koniec pracy obejmują grafik z uwzględnieniem tolerancji, a powrót nastąpił przed końcem zmiany. Przykładowo 07:00–10:00 i 11:00–15:00 daje 7 h pomiaru oraz 8 h zaliczonych przy grafiku 07:00–15:00. Samo wyjście nie tworzy nadgodzin.
4. Rozliczenie jest automatyczne i niezależne dla każdej osoby. Lista pokazuje miesiąc. Dla tygodnia i własnego zakresu podsumowanie obejmuje wskazane daty. Kolumna salda w szczegółach narasta od początku miesiąca. Dni wolne nie zwiększają liczby nieobecności.
5. Zmiana np. 22:00-06:00 przypada na dzień rozpoczęcia. Do końca planu nocnego czas jest przypisany poprzedniej dacie. Późniejsze minuty należą do nowego dnia. Unikaj nakładających się planów. Czas zapisujemy jako sekundy UTC. Raporty dotyczą Europe/Warsaw. Przy korekcie nieistniejąca godzina jest odrzucana, podczas powtórzonej godziny wybierz czas letni lub zimowy. Niejednoznaczna granica grafiku domyślnie oznacza pierwsze wystąpienie.
6. Wizyta rodzica musi trwać co najmniej ustawione minimum i przejść stabilizację. Odbiór jest liczony od wejścia opiekuna. Krótki powrót nie tworzy drugiego zdarzenia. Wspólne wizyty, sprzeczne okna lub nadmiernie długi pobyt wymagają kontroli. Bez odbioru czas dziecka jest niekompletny. Korekta dnia ma pierwszeństwo. Wyniki wnioskowane są przeliczane z historii opiekunów. Usunięcie rodzica może zmienić historię dziecka. Usunięcie historii dziecka ustala granicę ponownego wnioskowania.
7. Zmiana wyświetlanej nazwy nie zmienia klucza. Po zmianie identyfikatora osoby wybierz jej nową encję w dotychczasowym profilu. Po zmianie identyfikatora strefy przypisz nową strefę i zaktualizuj reguły. Stare wpisy zachowują dawny identyfikator. Zmiana grafiku i reguł przelicza także wcześniejsze dni. Utrwal szczególne dni wyjątkami lub wykonaj eksport przed zmianą.
8. Jedna karta udostępnia siedem widoków z tego samego modułu co panel. Karta obsługuje odczyt, szybkie deklaracje i eksport. Korekty wykonuje panel. Widoki odświeżają się co minutę poza edycją. Dostępny jest też przycisk Odśwież.

## Niezawodność i prywatność

Przejście musi być stabilne domyślnie przez 120 sekund. Sprawdzenie terminów następuje co 15 sekund. Znaczniki dotyczą początku stabilnego stanu. Integracja porównuje stan encji z nazwą strefy, jej identyfikatorem lub `home`. Używaj różnych nazw stref i trackerów raportujących nazwy stref. Tracker raportujący tylko dom i poza domem nie rozpozna biura. Strefy pasywne i nakładające się zależą od stanu wybranego przez HA. Sprzeczne odczyty są niepewne. Niedostępny tracker lub strefa nie zamyka pobytu. Po domyślnych 30 minutach utraty sygnału wpis jest przerwany bez wymyślonej godziny końca. Niezmienny prawidłowy stan nie pozwala rozpoznać zawieszonego urządzenia.

Po restarcie niepewne otwarte pobyty trafiają do weryfikacji. Przy późniejszym wyjściu wymagają ręcznego uzupełnienia. Retencja domyślnie obejmuje 24 miesiące, 0 wyłącza czyszczenie. Czyszczenie działa przy starcie i po zmianie dnia. Aktywne pobyty nie są kasowane. Usunięcie wpisu integracji pozostawia bazę w katalogu konfiguracji. Przy ponownym dodaniu zachowane ustawienia bazy mają pierwszeństwo. Przed trwałym wycofaniem użyj **Ustawienia → Usuwanie historii**, a po zatrzymaniu HA zabezpiecz lub usuń bazę zgodnie z własnym planem kopii.

## API administratora

WebSocket `presence_ledger/request` przyjmuje `op` oraz obiekt `args`. Operacje to `read`, `csv`, `visit`, `day`, `settings` i `purge`. Ten sam backend obsługuje akcję zwracającą odpowiedź. Przykład odczytu z ponownym przeliczeniem przedstawiono poniżej.

```yaml
action: presence_ledger.manage
data:
  operation: read
  data:
    from: "2026-01-01"
    to: "2026-01-31"
    person: person.anna
response_variable: ledger
```

Dla `csv` dodaj `table` o wartości `visits`, `work` lub `care`. Operacja `visit` wymaga person, zone, start, opcjonalnego end i note. Przy edycji podaj też id i original_end z odczytu. Daty wpisuj jako czas lokalny ISO, np. `2026-01-05T07:00`. Operacja `day` przyjmuje person, day, status, note i opcjonalnie plan, credit w minutach. Przykładowy status urlopu to `leave`. Nie umieszczaj danych osobowych w publicznych logach automatyzacji.

## Testy i publikacja

Lokalnie użyj Pythona 3.12 lub nowszego z bazą stref czasowych (pakiet tzdata na Windows) i Node.js. Do testu interfejsu potrzebny jest Playwright z Chromium. Zależności testowe nie są wymagane w działającej integracji.

```sh
python -m unittest discover -s tests -v
node --check custom_components/presence_ledger/ledger.js
npm install --no-save playwright
npx playwright install chromium
python tests/fixture.py > fixture.json
node tests/frontend.cjs fixture.json
```

W lokalnym repozytorium Git skonfigurowano gałąź main i zdalny adres origin. Po utworzeniu pustego repozytorium i sprawdzeniu licencji MIT, zawartości oraz adresu wykonaj `git push -u origin main`. Dla kopii z ZIP najpierw zainicjuj Git, dodaj origin, pliki i commit. Sprawdź GitHub Actions oraz instalację na kopii HA zgodnie z audytem. Przed publikacją wydania uzupełnij opis i tematy repozytorium, ustaw wersję manifestu, utwórz zgodny tag i GitHub Release. Zweryfikuj pobranie z HACS jako repozytorium niestandardowe. Dodanie do domyślnego katalogu HACS to osobny proces.

## Dokumentacja źródłowa

[Config Flow](https://developers.home-assistant.io/docs/config_entries_config_flow_handler/) · [Nasłuchiwanie zmian stanów](https://developers.home-assistant.io/blog/2024/04/13/deprecate_async_track_state_change/) · [Zasoby statyczne](https://developers.home-assistant.io/blog/2024/06/18/async_register_static_paths/) · [WebSocket](https://developers.home-assistant.io/docs/frontend/extending/websocket-api/) · [Karty](https://developers.home-assistant.io/docs/frontend/custom-ui/custom-card/) · [HACS](https://www.hacs.xyz/docs/publish/integration/)

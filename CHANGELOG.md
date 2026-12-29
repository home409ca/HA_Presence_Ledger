# Historia zmian

## 0.2.3

- W Historii jedna lista łączy statusy i korekty. Pola czasu pojawiają się tylko przy innych godzinach i nadgodzinach.
- Porzucenie żółtego podglądu minionego dnia ustawia Wolne/Święto, z zachowaniem ochrony zatwierdzonych korekt.
- Karta sprawdza obsługę korekt przez serwer. Korekty pracy mają osobną operację WebSocket i nie uruchamiają ponownego pomiaru pobytów. Zaktualizuj cały katalog integracji i uruchom ponownie HA.

## 0.2.2

- Ręczny wybór żółtego statusu minionego dnia pracy wymaga wskazania powodu korekty. Zmiana daty porzuca niezapisany podgląd.

## 0.2.1

- Historia obsługuje filtr pojedynczej daty, zmianę statusu pracy, usuwanie pobytu i czyszczenie strefy Dom dla jednej osoby. Etykiety pracy to teraz „Byłem w pracy”, „Urlop” i „Wolne/Święto”.

- Poprawiono edycję dni z indywidualnym grafikiem. Błędy wpisu dnia nie dotyczą teraz nakładania się pobytów.
- Zastąpienie zapisanej korekty zwykłym statusem wymaga kliknięcia Zapisz. Pozostałe szybkie oznaczenia nadal zapisują się od razu.
- Praca zdalna jest fioletowa. Inne godziny pracy liczone są co do minuty i oznaczane kolorem żółtym, niebieskim albo jaskrawozielonym zależnie od normy.
- Test karty w Edge wysyła żądania do silnika Python z tymczasową bazą SQLite.

## 0.2.0

- **Zmiana nieodwracalna bez kopii zapasowej.** Przy pierwszym uruchomieniu migracja usuwa zwykłe pobyty i ich przypisania. Pozostają praca i opieka.
- Żółty dzień pracy ma jeden przycisk Edytuj. Dostępne są nadgodziny, inne godziny pracy i praca zdalna.
- Historia łączy pracę, opiekę i korekty z filtrem Do sprawdzenia.
- Usunięto osobne widoki raportu, rodziny i osi czasu oraz eksport CSV.
- W formularzu dziecka przypisanie opiekunowi wolnej strefy opieki jest automatyczne.

## 0.1.7

- Pełne dni nieobecności liczą się tylko w dniach. Podsumowanie nie dolicza ich ponownie w godzinach także dla starszych raportów zawierających niedobór godzin za cały dzień.
- Puste pole przy zerowym saldzie bez nieobecności. Niebieski napis „Nadgodziny 1h” dla dodatkowej godziny.
- Sprawdzono podsumowania z SQLite w panelu i na karcie.

## 0.1.6

- Oddzielne podsumowanie nieobecnych dni i brakujących godzin.
- Wyjście i powrót w czasie pełnej zmiany nie pomniejszają normy. Surowe pobyty pozostają w historii.
- Nieobecności w pracy i żłobku są wyliczane z grafiku i pobytów. Brak odczytu po zakończeniu planu może oznaczać nieobecność także przy awarii lokalizacji.
- Trzy kolory kalendarza i neutralne dni bez planu.

## 0.1.5

- Szybkie oznaczanie obecności, niepełnego dnia, nieobecności i dnia wolnego z możliwością cofnięcia.
- Strzałki do zmiany miesiąca, bardziej zwarty kalendarz i wiersze osób.
- Opcjonalne podsumowania godzin i tabele, domyślnie ukryte. Można wyłączyć oznaczanie kliknięciem dnia.

## 0.1.4

- Lista wybranych osób z miesięczną frekwencją i saldem.
- Własny nagłówek i niezależna widoczność elementów karty w edytorze.

## 0.1.3

- Ręczna deklaracja dnia pracy lub opieki bez godzin. Cofnięcie przywraca wcześniejszą korektę.
- Automatyczne ładowanie karty przy uruchomieniu frontendu, niezależnie od otwarcia panelu.

## 0.1.2

- Wspólny pulpit i widoki osób z trzema poziomami szczegółów oraz czterema motywami.
- Dni pracy i opieki w stosunku do planu, prosty widok pobytów w domu.
- Automatyczne bilansowanie miesięczne bez zatwierdzania i odliczania przerwy. Zmienia sposób przeliczania poprzednich okresów.
- Wykrywanie dni bez wejścia tylko przy ciągłym monitorowaniu regularnego grafiku.

## 0.1.1

- Dodawanie osób i edycja stref przez Konfiguruj w istniejącym wpisie Home Assistant.
- Zmiana obsługi formularzy w panelu, walidacja duplikatów i brakujących stref.
- Czas pobytu w każdej strefie, w tym w Domu, na pulpicie i w historii.

## 0.1.0 · wersja testowa

- Dodano konfigurację przez Home Assistant, stabilizację zmian stanów i historię SQLite.
- Wprowadzono harmonogramy, bilanse, opiekę bez trackera dziecka i korekty.
- Dodano panel administratora, kartę z edytorem i sześcioma widokami, eksport CSV i sygnalizację problemów ze źródłami.
- Przed pierwszym wydaniem należy zweryfikować instalację, aktualizację i restart w testowym HA oraz przejść walidację HACS.

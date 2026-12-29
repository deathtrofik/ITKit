export interface GeneratorCategory {
  id: string
  en: string
  ru: string
  methods: GeneratorMethod[]
}
export interface GeneratorMethod { id: string; en: string; ru: string }

function category(id: string, en: string, ru: string, names: string, translations: string): GeneratorCategory {
  const methods = names.split(" ")
  const labels = translations.split("|")
  if (methods.length !== labels.length) throw new Error(`Invalid generator catalog: ${id}`)
  return { id, en, ru, methods: methods.map((name, i) => ({ id: name, en: name.replace(/([a-z0-9])([A-Z])/g, "$1 $2").replace(/^./, c => c.toUpperCase()), ru: labels[i] })) }
}

export const generatorCategories: GeneratorCategory[] = [
  category("person", "Person", "Люди", "firstName lastName middleName fullName gender sex sexType bio prefix suffix jobTitle jobDescriptor jobArea jobType zodiacSign", "Имя|Фамилия|Второе имя|Полное имя|Гендер|Пол|Тип пола|Биография|Обращение|Суффикс имени|Должность|Определение должности|Область работы|Тип работы|Знак зодиака"),
  category("location", "Address and location", "Адреса и география", "zipCode city buildingNumber street streetAddress secondaryAddress county country continent countryCode state direction cardinalDirection ordinalDirection timeZone language latitude longitude nearbyGPSCoordinate", "Почтовый индекс|Город|Номер дома|Улица|Адрес|Дополнение к адресу|Округ|Страна|Континент|Код страны|Регион|Направление|Сторона света|Промежуточное направление|Часовой пояс|Язык|Широта|Долгота|Ближайшие координаты"),
  category("internet", "Internet", "Интернет", "email exampleEmail username displayName protocol httpMethod httpStatusCode url domainName domainSuffix domainWord ip ipv4 ipv6 port userAgent mac password emoji jwtAlgorithm jwt", "Электронная почта|Пример почты|Имя пользователя|Отображаемое имя|Протокол|Метод HTTP|Код ответа HTTP|Ссылка|Доменное имя|Доменная зона|Имя домена|IP-адрес|IPv4-адрес|IPv6-адрес|Порт|User-Agent|MAC-адрес|Пароль для тестов|Эмодзи|Алгоритм JWT|Тестовый JWT"),
  category("phone", "Phone", "Телефоны", "number imei", "Номер телефона|IMEI"),
  category("date", "Date and time", "Дата и время", "month weekday timeZone anytime past future recent soon birthdate", "Месяц|День недели|Часовой пояс|Дата|Прошедшая дата|Будущая дата|Недавняя дата|Ближайшая дата|Дата рождения"),
  category("number", "Numbers", "Числа", "int float binary octal hex bigInt romanNumeral", "Целое число|Дробное число|Двоичное число|Восьмеричное число|Шестнадцатеричное число|Большое целое число|Римское число"),
  category("datatype", "Data types", "Типы данных", "boolean", "Логическое значение"),
  category("identifiers", "Identifiers", "Идентификаторы", "cuid2", "CUID2"),
  category("string", "Strings and identifiers", "Строки и идентификаторы", "alpha alphanumeric binary octal hexadecimal numeric sample uuid ulid nanoid symbol", "Буквы|Буквы и цифры|Двоичная строка|Восьмеричная строка|Шестнадцатеричная строка|Цифры|Случайная строка|UUID|ULID|Nano ID|Символ"),
  category("commerce", "Commerce", "Торговля", "department productName price productAdjective productMaterial product productDescription isbn", "Отдел|Название товара|Цена|Свойство товара|Материал товара|Товар|Описание товара|ISBN"),
  category("company", "Company", "Компании", "name catchPhrase buzzPhrase catchPhraseAdjective catchPhraseDescriptor catchPhraseNoun buzzAdjective buzzVerb buzzNoun", "Название компании|Слоган|Деловая фраза|Свойство слогана|Описание слогана|Существительное слогана|Деловое прилагательное|Деловой глагол|Деловое существительное"),
  category("finance", "Finance", "Финансы", "accountNumber accountName routingNumber amount transactionType currency currencyCode currencyName currencySymbol currencyNumericCode bitcoinAddress litecoinAddress creditCardNumber creditCardCVV creditCardIssuer pin ethereumAddress iban bic transactionDescription", "Номер счёта|Название счёта|Маршрутный номер|Сумма|Тип операции|Валюта|Код валюты|Название валюты|Символ валюты|Числовой код валюты|Адрес Bitcoin|Адрес Litecoin|Номер тестовой карты|Тестовый CVV|Эмитент карты|Тестовый PIN|Адрес Ethereum|IBAN|BIC|Описание операции"),
  category("database", "Database", "Базы данных", "column type collation engine mongodbObjectId", "Столбец|Тип данных|Правило сортировки|Движок БД|MongoDB ObjectId"),
  category("system", "System", "Система", "fileName commonFileName mimeType commonFileType commonFileExt fileType fileExt directoryPath filePath semver networkInterface cron", "Имя файла|Имя распространённого файла|Тип MIME|Распространённый тип файла|Распространённое расширение|Тип файла|Расширение файла|Путь к папке|Путь к файлу|Версия SemVer|Сетевой интерфейс|Выражение cron"),
  category("git", "Git", "Git", "branch commitEntry commitMessage commitDate commitSha", "Ветка|Запись коммита|Сообщение коммита|Дата коммита|Хеш коммита"),
  category("lorem", "Lorem ipsum", "Рыба-текст", "word words sentence slug sentences paragraph paragraphs text lines", "Слово|Слова|Предложение|Slug|Предложения|Абзац|Абзацы|Текст|Строки"),
  category("word", "Words", "Слова", "adjective adverb conjunction interjection noun preposition verb sample words", "Прилагательное|Наречие|Союз|Междометие|Существительное|Предлог|Глагол|Слово|Слова"),
  category("animal", "Animals", "Животные", "dog cat snake bear lion cetacean horse bird cow fish crocodilia insect rabbit rodent type petName", "Собака|Кошка|Змея|Медведь|Лев|Китообразное|Лошадь|Птица|Корова|Рыба|Крокодиловое|Насекомое|Кролик|Грызун|Тип животного|Кличка питомца"),
  category("food", "Food", "Еда", "adjective description dish ethnicCategory fruit ingredient meat spice vegetable", "Свойство блюда|Описание блюда|Блюдо|Кухня|Фрукт|Ингредиент|Мясо|Специя|Овощ"),
  category("vehicle", "Vehicles", "Транспорт", "vehicle manufacturer model type fuel vin color vrm bicycle", "Транспортное средство|Производитель|Модель|Тип транспорта|Топливо|VIN|Цвет|Регистрационный номер|Велосипед"),
  category("airline", "Air travel", "Авиаперелёты", "airport airline airplane recordLocator seat aircraftType flightNumber", "Аэропорт|Авиакомпания|Самолёт|Код бронирования|Место|Тип самолёта|Номер рейса"),
  category("book", "Books", "Книги", "author format genre publisher series title", "Автор|Формат|Жанр|Издательство|Серия|Название"),
  category("music", "Music metadata", "Музыкальные метаданные", "album artist genre songName", "Название альбома|Имя исполнителя|Жанр|Название песни"),
  category("color", "Colors", "Цвета", "human space cssSupportedFunction cssSupportedSpace rgb cmyk hsl hwb lab lch colorByCSSColorSpace", "Название цвета|Цветовое пространство|Функция CSS|Пространство CSS|RGB|CMYK|HSL|HWB|Lab|LCH|Цвет CSS"),
  category("hacker", "Technical phrases", "Технические фразы", "abbreviation adjective noun verb ingverb phrase", "Сокращение|Прилагательное|Существительное|Глагол|Глагол с окончанием ing|Фраза"),
  category("image", "Image URLs", "Ссылки на изображения", "avatar avatarGitHub personPortrait url urlLoremFlickr urlPicsumPhotos dataUri", "Аватар|Аватар GitHub|Портрет|Ссылка на изображение|Ссылка LoremFlickr|Ссылка Picsum|Изображение Data URI"),
  category("science", "Science", "Наука", "chemicalElement unit", "Химический элемент|Единица измерения")
]

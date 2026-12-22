/* Сторінки розмальовок — контурні малюнки з Canva, переведені у вектор (img/pages/*.svg).
 * Поле v — версія малюнка: якщо замінити картинку, збільште v, і старий прогрес
 * розфарбування не накладатиметься на новий контур.
 * ref — кольоровий зразок (розфарбований у Canva й суміщений з контуром) для режиму
 * «За номерами»; colors — скільки кольорів у палітрі номерів.
 */
window.FW_PAGES = [
  { id: 'dragons', v: 1, title: 'Дракон і маля', subtitle: 'Чорний дракон оберігає маленького дракончика', src: 'img/pages/dragons.svg', ref: 'img/pages/dragons-ref.jpg', colors: 16 },
  { id: 'art-tairn', v: 1, title: 'Чорний дракон', subtitle: 'Голова дракона під місяцем', src: 'img/pages/art-tairn.svg', ref: 'img/pages/art-tairn-ref.jpg', colors: 16 },
  { id: 'art-andarna', v: 1, title: 'Золота драконка', subtitle: 'Маля з пір’ястим хвостом на лузі', src: 'img/pages/art-andarna.svg', ref: 'img/pages/art-andarna-ref.jpg', colors: 16 },
  { id: 'art-basgiath', v: 1, title: 'Фортеця на скелі', subtitle: 'Військовий коледж і дракони в небі', src: 'img/pages/art-basgiath.svg', ref: 'img/pages/art-basgiath-ref.jpg', colors: 16 },
  { id: 'art-parapet', v: 1, title: 'Міст над прірвою', subtitle: 'Вузький парапет під вітром і дощем', src: 'img/pages/art-parapet.svg', ref: 'img/pages/art-parapet-ref.jpg', colors: 16 },
  { id: 'art-flight', v: 1, title: 'Політ вершниці', subtitle: 'Дракон із вершницею над горами', src: 'img/pages/art-flight.svg', ref: 'img/pages/art-flight-ref.jpg', colors: 16 },
  { id: 'art-daggers', v: 1, title: 'Три кинджали', subtitle: 'Гравійовані клинки в орнаменті', src: 'img/pages/art-daggers.svg', ref: 'img/pages/art-daggers-ref.jpg', colors: 16 },
  { id: 'art-mandala', v: 1, title: 'Мандала ока', subtitle: 'Око дракона в колі з пір’я та луски', src: 'img/pages/art-mandala.svg', ref: 'img/pages/art-mandala-ref.jpg', colors: 16 },
  { id: 'art-glass', v: 1, title: 'Готичний вітраж', subtitle: 'Щит IV з крилами у стрілчастому вікні', src: 'img/pages/art-glass.svg', ref: 'img/pages/art-glass-ref.jpg', colors: 16 },
];

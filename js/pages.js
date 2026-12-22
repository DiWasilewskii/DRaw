/* Сторінки розмальовок — контурні малюнки з Canva, переведені у вектор (img/pages/*.svg).
 * Поле v — версія малюнка: якщо замінити картинку, збільште v, і старий прогрес
 * розфарбування не накладатиметься на новий контур.
 * ref — кольоровий зразок (розфарбований у Canva й суміщений з контуром) для режиму
 * «За номерами»: кожна ділянка залита рівно одним кольором із pal (палітра номерів).
 */
window.FW_PAGES = [
  { id: 'dragons', v: 1, title: 'Дракон і маля', subtitle: 'Чорний дракон оберігає маленького дракончика', src: 'img/pages/dragons.svg', ref: 'img/pages/dragons-ref.jpg?v=3',
    pal: 'f8d268 fac22d f0b060 ceb590 b8b2a8 e4aa2c f39525 54b6f6 dd8225 b39239 ea5763 ae7633 d8517b ac6c15 737271 7a59ab 56637e a74b10 7e511d 327421 535665 43539b 1a6a49 7a3c1a 46494c 8b244d 14651c 03554a 1f5014 2f3a54 2b259b 462d0a 0c4612 043174' },
  { id: 'art-tairn', v: 1, title: 'Чорний дракон', subtitle: 'Голова дракона під місяцем', src: 'img/pages/art-tairn.svg', ref: 'img/pages/art-tairn-ref.jpg?v=3',
    pal: '7bdffa ccb38f f8b605 b6b0a6 5bd3e2 a4acb3 6fc453 9c9187 9884bd 8b8e9d 2ea4e2 5a9735 3390a1 75747b 895ea7 3474d6 2b8952 2a78a2 56637e 65539b 605f65 2c8324 59476f 1a5e22 3e404c 08584e 035421 184330 342b63 113e57 073f1a' },
  { id: 'art-andarna', v: 1, title: 'Золота драконка', subtitle: 'Маля з пір’ястим хвостом на лузі', src: 'img/pages/art-andarna.svg?v=2', ref: 'img/pages/art-andarna-ref.jpg?v=3',
    pal: 'e9e9e9 f9e8ad edd480 fbc805 3fe8eb b4cf2a 40d2f3 fc7cab dca42a fa7d8f f39400 88a1b2 bf7992 9c8e77 d57d24 6ab415 f37105 7a8db2 8c8b8b 91972b 05b2eb 9b66bd 24bd1e 42a913 0490f3 5f831b eb4000 97611c 348518 049302 924618 0b740f 523512 224e0c 2c3457 074404' },
  { id: 'art-basgiath', v: 1, title: 'Фортеця на скелі', subtitle: 'Військовий коледж і дракони в небі', src: 'img/pages/art-basgiath.svg?v=2', ref: 'img/pages/art-basgiath-ref.jpg?v=3',
    pal: 'fae584 f3c77c b2de63 cfd124 e4bc5a cbae1e cca34b 72c14a c68545 92877f a58745 838493 786ff0 9363e4 a07140 c86214 5c8e29 737275 c93f08 56637e 725c2f 4a6d25 2e7b1a 266593 90320f 1f5573 285f19 bb1107 374d23 3e4246 85130e 21431a 023393 033173 4d1c10 08176d' },
  { id: 'art-parapet', v: 1, title: 'Міст над прірвою', subtitle: 'Вузький парапет під вітром і дощем', src: 'img/pages/art-parapet.svg?v=2', ref: 'img/pages/art-parapet-ref.jpg?v=3',
    pal: 'eeeeee b9a484 a5a19a c5966f 39bfdd b59042 36acec 8d70a1 4c8c94 ab6d14 726595 fa3a03 557c39 0382dd 347294 a64d0f 815b1e 4c623b 565651 326c2b 7d451a a9300e ef0205 0d4cd2 34562f 623a0a 184555 9c0d0e 373046 621e02 472809 042c55 5b0702 3b0701' },
  { id: 'art-flight', v: 1, title: 'Політ вершниці', subtitle: 'Дракон із вершницею над горами', src: 'img/pages/art-flight.svg?v=2', ref: 'img/pages/art-flight-ref.jpg?v=3',
    pal: 'f5ebd8 aef0fa e9dac0 ecdcaa e0c982 94d4fc d4ba93 bdb7ab 91b2ef 47cbe3 ac9d7d c79920 968c80 a28a65 868995 c1741a 818f11 837c5d 8c774a 1392e3 636675 84622d 4a7d03 49721f 1c5cd8 914223 148309 246b42 166b61 544e2a 18682f 236313 623b1d 3c3e4a 0b4d39 074914' },
  { id: 'art-daggers', v: 1, title: 'Три кинджали', subtitle: 'Гравійовані клинки в орнаменті', src: 'img/pages/art-daggers.svg', ref: 'img/pages/art-daggers-ref.jpg?v=3',
    pal: 'fcecc4 dbe1e5 f0d89f f4cf2e c1bea8 adbbc3 5fdce2 f3b403 eca427 b5a85d d48e16 b09258 ec8300 33b2e2 3bb1bf ef6807 ac8513 59a113 c45a14 a7640e 0f84bf e83600 7e469d 43751d 1d8c03 a6430c e11e0e 255e73 6a4c0b 375157 1b6611 991d0b 2c4818 0b3e73 153f10 0f246d' },
  { id: 'art-mandala', v: 1, title: 'Мандала ока', subtitle: 'Око дракона в колі з пір’я та луски', src: 'img/pages/art-mandala.svg', ref: 'img/pages/art-mandala-ref.jpg?v=3',
    pal: 'f9d45a ffb703 c8a0e6 6ec1e4 90be3c f3722c e95489 43aa4f c46e1e 00a68c 0096c7 8e44ad d62839 b41e5a 5e3596 214ba0' },
  { id: 'art-glass', v: 1, title: 'Готичний вітраж', subtitle: 'Щит IV з крилами у стрілчастому вікні', src: 'img/pages/art-glass.svg', ref: 'img/pages/art-glass-ref.jpg?v=3',
    pal: 'faed7e ebdbc0 fcd54b ebc9a9 d8bd97 f5ba1c f5ad44 b0c83f ed8b15 5daddd f86d85 ed7740 e6659a da66b5 74ab48 6fae2a 36b733 4397b4 ef4d1c 8e7250 db493c 439535 3275dd 91478e 9b4b4c 865a34 56637e 983c6d 5e5f4f 1d6ab4 713e86 4e5266 2344ab 54385e 3e2417' },
];

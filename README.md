# Yellow Flowers

```text
         .-.  .-.
     .-.(   \/   ).-.
    (   \.-""""-./   )
  .--\ .'o0o00o0o'. /--.
 (    |o0@0@00@0@0o|    )
  '--/ '.0o0oo0o0.' \--'
    (   /'-....-'\   )
     '-'(   /\   )'-'         /\_____/\
         '-'||'-'            /  o   o  \
        .-. ||              (  =  v  =  )
        \  \||  .-.          \   ---   /
         '-.|| /  /           )       (    _
            ||/.-'           /  |   |  \  ( \
            ||              (___|___|___)__)/
~^~"~^~~^~"~||~^~"~^~~^~"~^~~^~"~^~~^~"~^~~
```

A 3D sunflower made of letters. It turns towards your pointer or finger, the way young sunflowers follow the sun. There is also a cat.

**Open it: https://kaikrmen.github.io/Yellow-Flowers/**

![The sunflower opens its petals and follows the sun across the sky, next to a black cat](images/sunflower.gif)

In Latin America, people give yellow flowers on 21 September. This page lets you give some too, even if the florist is closed.

## How to give a flower

1. Open the page and choose a sunflower, a tulip or a daisy. One, or a bouquet of twelve.
2. Press **Give this flower**. Write a name and a few words.
3. Press **Copy link** and paste it in a chat. The page opens with your words and the petals open.

You can also press **copy as text** to send the flower itself, made of letters. It is less than 30 characters wide, so it fits on a phone.

Before you leave, try these:

- **Move the sun** with the mouse, your finger or the arrow keys. The flower follows it.
- **Pluck the petals** and ask the old question: loves me, loves me not.
- **Turn on the night** to see the fireflies.
- **Pet the cat.** Pluck all the petals and see what it does with the last one.

The page starts in English. For Spanish, press **Español** or add `?lang=es` to the address. A gift opens in the language you wrote it in.

## Run it, or make your own

There is nothing to install.

```bash
git clone https://github.com/kaikrmen/Yellow-Flowers.git
cd Yellow-Flowers
```

Open `index.html` with a double click. To see the page with its own fonts, use a small local server instead:

```bash
python -m http.server 8000
```

Then visit http://localhost:8000.

To have your own page, fork this repository, change the sentences in `js/words.js`, and turn on GitHub Pages in the settings of your fork. To invent a new flower, add a line to `KINDS` in `js/flower.js`.

## How the flower works

The idea comes from the famous spinning donut written in C: take points in space, turn them, flatten them, and print a character for each one.

### 1. A petal is a line that bends

Imagine walking from the middle of the flower to the tip of a petal. `u` is how far you are: 0 at the start, 1 at the tip. At each step you look at your slope, and move a little:

```js
r += Math.cos(slope) * step; // away from the middle
z += Math.sin(slope) * step; // towards you
```

If the slope is steep, the petal folds over the middle and the flower is closed. If it is gentle, the petal lies open. Opening the flower only means going from one slope to the other.

A sine gives the petal its width: thin, then wide, then thin again.

### 2. Turn it

To shake your head, `x` and `z` mix. To nod, `y` and `z` mix. Each turn is one sine and one cosine:

```js
x2 = x * Math.cos(yaw) + z * Math.sin(yaw);
z2 = z * Math.cos(yaw) - x * Math.sin(yaw);
```

The two angles come from the position of the sun, and the flower moves a little closer to them in every frame. That is why it follows you without hurry.

### 3. Who is in front?

Many points fall on the same cell of the grid. Each cell remembers how close its point is, and only a closer one may replace it. This is called a **z-buffer**.

### 4. Light becomes colour

Every bit of petal looks in some direction. If that direction is close to the direction of the sun, the cell gets a light yellow. If not, a dark orange. The character is the stroke that best follows the petal: `|`, `/`, `-` or `\`.

### 5. The seeds know a secret

Seed number `n` goes here:

```js
angle = n * 137.5; // degrees
distance = Math.sqrt(n);
```

That is all. With 137.5 degrees, the **golden angle**, no two seeds line up and there are no gaps. Real sunflowers do the same. Change it to 137 or 140 in `js/flower.js` (`GOLDEN_ANGLE`) and watch the pattern break into spokes.

The twelve flowers of the bouquet are placed with the same rule.

### 6. Why 21 petals

21 is a Fibonacci number, and sunflowers like those. It is also the day of the yellow flowers. And it is odd, so "loves me, loves me not" always ends well. The tulip has 7 here for the same reason. Real ones have 6, which is bad news.

## The files

| File | What is inside |
| --- | --- |
| `index.html` | The page |
| `style.css` | The colours, the letters, the layout |
| `js/words.js` | Every sentence, in both languages. Start here to make it yours |
| `js/screen.js` | A screen made of characters |
| `js/flower.js` | The maths of the flower |
| `js/cat.js` | The cat |
| `js/app.js` | The sun, the gift, the buttons |

## Where the dedication lives

In the link, after the `#`. Browsers do not send that part to the server, so nobody stores it. Anyone with the link can read it, so do not write secrets. The page treats it as plain text, cuts it if it is too long, and does not load anything from other sites.

## En español

Una flor en 3D hecha de letras, que gira hacia tu dedo como si fuera el sol. Sirve para regalar flores amarillas a alguien que está lejos.

1. Abre la página y elige un girasol, un tulipán o una margarita. Una flor o un ramo de doce.
2. Pulsa **Regalar esta flor** y escribe un nombre y unas palabras.
3. Pulsa **Copiar enlace** y pégalo en el chat.

También puedes copiar la flor como texto, deshojarla (siempre acaba en "me quiere"), encender la noche y acariciar al gato. La página empieza en inglés: pulsa **Español** o añade `?lang=es` a la dirección.

Para usar el código no hay que instalar nada: descarga el proyecto y abre `index.html`. Las frases están en `js/words.js`.

## Licence

[MIT](LICENSE). The two fonts, [Ranchers](https://fonts.google.com/specimen/Ranchers) (reduced and renamed "Amarillas") and [Martian Mono](https://github.com/evilmartians/mono), use the SIL Open Font License; the texts are in `fonts/`.

Made by Carmen Cecilia León: [GitHub](https://github.com/kaikrmen), [LinkedIn](https://www.linkedin.com/in/krmenkashi).

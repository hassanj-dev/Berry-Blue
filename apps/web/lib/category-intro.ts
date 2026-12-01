// Text for each main category page.
// intro: short, used as the meta description and under the heading.
// body: 2 short paragraphs shown at the bottom of page 1.
// faqs: shown as visible text (no FAQ schema: Google no longer shows it for most sites).
// Read every paragraph and put it in your own words before you deploy.
export type CategoryContent = {
  intro: string;
  body: string[];
  faqs: { q: string; a: string }[];
};

const content: Record<string, CategoryContent> = {
  action: {
    intro:
      "Fast reactions, quick fights and close calls. Play free action games in your browser on your phone, tablet or computer, with nothing to download and no sign-up.",
    body: [
      "Action games on BerryBlue are built around speed and timing. You might dodge obstacles in a runner, fight off waves of enemies or race a countdown. Most rounds last only a few minutes, so they suit a quick break as well as a longer session.",
      "On a computer, action games usually use the arrow keys or WASD to move and the spacebar or mouse for actions. On a phone or tablet you get on-screen buttons or swipe controls. Start on the easy setting, learn the pattern of each level and watch the edges of the screen, where most threats appear.",
    ],
    faqs: [
      {
        q: "Do I need to download an action game?",
        a: "No. Every action game on BerryBlue opens in your browser. There is nothing to install and you do not need an account.",
      },
      {
        q: "Which controls do action games use?",
        a: "Most use the arrow keys or WASD on desktop and touch controls on phones. The game page shows which devices a game supports.",
      },
    ],
  },
  adventure: {
    intro:
      "Explore new worlds, find hidden items and follow a story. Play free adventure games in your browser on any device, with no download needed.",
    body: [
      "Adventure games ask you to look around, collect items and work out where to go next. Some are story-driven and some are about reaching the end of a level full of traps and secrets. They are usually slower than action games, so you can take your time.",
      "Most adventure games use the mouse or touch screen to click and move, and a few use the arrow keys. If you get stuck, go back to the last place you saw something you could not use yet. Many puzzles are solved by an item you picked up earlier.",
    ],
    faqs: [
      {
        q: "Are adventure games free on BerryBlue?",
        a: "Yes. Every game is free to play in your browser, with no sign-up.",
      },
      {
        q: "Can I save my progress?",
        a: "That depends on the game. Some games save in your browser, so use the same browser and device when you come back.",
      },
    ],
  },
  arcade: {
    intro:
      "Classic arcade-style games that are easy to pick up and hard to put down. Chase a high score in free arcade games that open straight in your browser.",
    body: [
      "Arcade games keep the rules simple and the pace quick. You play a short round, try to beat your best score and start again. That is why many of them are hard to stop playing.",
      "Controls are usually one or two buttons: tap, click or press the arrow keys. Focus on staying alive rather than on points at first, because a long run always scores higher than a risky one. Your score depends on practice, so play the same game a few times before you move on.",
    ],
    faqs: [
      {
        q: "What is an arcade game?",
        a: "A game with simple rules, short rounds and a score to beat, in the style of old arcade machines.",
      },
      {
        q: "Do arcade games work on a phone?",
        a: "Most do. Check the device icons on each game page to see where it works best.",
      },
    ],
  },
  beauty: {
    intro:
      "Dress up, style hair, try makeup and design looks. Play free beauty games in your browser on your phone, tablet or computer.",
    body: [
      "Beauty games let you pick outfits, hairstyles and makeup and see the result straight away. There are no wrong answers and no timers in most of them, so you can try as many looks as you like.",
      "Most beauty games are played by tapping or clicking items and dragging them into place. They work well on a touch screen. Try mixing colours you would not normally pick, because the best looks are often the unexpected ones.",
    ],
    faqs: [
      {
        q: "Are beauty games free?",
        a: "Yes. They are free to play in your browser and you do not need to sign up.",
      },
      {
        q: "Can I play on a tablet?",
        a: "Yes. Beauty games are made for tapping and dragging, so a tablet or phone works well.",
      },
    ],
  },
  casual: {
    intro:
      "Relaxed games for a short break, with simple rules and no pressure. Play free casual games on any device, with nothing to install.",
    body: [
      "Casual games are made for short breaks. The rules are easy to learn in a few seconds, and you can stop at any moment without losing much. Many are about matching, collecting or tapping at the right time.",
      "Most casual games need only a mouse click or a finger tap. If you want a calm session, pick a game without a timer. If you want a challenge, look for one with levels that get harder as you go.",
    ],
    faqs: [
      {
        q: "What makes a game casual?",
        a: "Simple rules, short rounds and no need to learn complicated controls.",
      },
      {
        q: "Do I need an account to play?",
        a: "No. Open a game and start playing.",
      },
    ],
  },
  fighting: {
    intro:
      "Punch, kick and block your way to victory. Play free fighting games in your browser, alone or against a friend, with no download.",
    body: [
      "Fighting games are one-on-one battles where timing matters more than speed. You learn how to attack, when to block and how to use special moves. Many let you play against the computer or against a friend on the same keyboard.",
      "On desktop, fighting games usually use WASD or the arrow keys for movement and a few letter keys for attacks. Learn one combo well before you try a second one, and block more than you think you need to at the start.",
    ],
    faqs: [
      {
        q: "Can I play fighting games with a friend?",
        a: "Many fighting games have a two-player mode on one keyboard. Look for the 2 player label on the game page.",
      },
      {
        q: "Are these games violent?",
        a: "They are cartoon-style fights. If a game is not right for your age, use the report button on its page.",
      },
    ],
  },
  io: {
    intro:
      "Join a match in seconds and play against people from around the world. Free .io games that run in your browser, with no download.",
    body: [
      ".io games are simple multiplayer games. You join a live match in a few seconds, play against other people and try to become the biggest, fastest or last one standing. Matches are short, so you can play one round or ten.",
      "Controls are usually the mouse or the arrow keys. Start small, stay away from the biggest players and look for easy gains near the edge of the map. Because other people are playing, a game can be slower when many players join at once.",
    ],
    faqs: [
      {
        q: "What does .io mean?",
        a: "It is a name used for simple multiplayer browser games where you play against others online.",
      },
      {
        q: "Do I need an account?",
        a: "No. Most .io games let you pick a nickname and play straight away.",
      },
    ],
  },
  multiplayer: {
    intro:
      "Play with a friend or against players online. Free multiplayer games that open in your browser on any device.",
    body: [
      "Multiplayer games are more fun with another person. Some let you share one keyboard with a friend, and others match you with players online. There are racing, sports, board and battle games to choose from.",
      "For two players on one keyboard, each player usually gets one side: WASD for the first player and the arrow keys for the second. Agree on the rules before you start, and switch places after a few rounds so it stays fair.",
    ],
    faqs: [
      {
        q: "Can two people play on one computer?",
        a: "Yes, many games have a 2 player mode on the same keyboard. Check the game page for the controls.",
      },
      {
        q: "Do multiplayer games cost anything?",
        a: "No. Every game on BerryBlue is free to play.",
      },
    ],
  },
  puzzle: {
    intro:
      "Think it through and solve it. Free puzzle games that test your logic and patience, playable in your browser on any device.",
    body: [
      "Puzzle games train your attention and logic. Some ask you to match shapes, some to slide tiles into place and some to find a path through a maze. Early levels are easy, and later ones need more planning.",
      "Most puzzle games use the mouse or a tap. If you are stuck, look at the whole board before you move and try to find the move that opens up the most options. A short break often helps more than another minute of staring.",
    ],
    faqs: [
      {
        q: "Are puzzle games good for the brain?",
        a: "They give your logic and memory a workout, and they are fun. They are not a substitute for medical advice.",
      },
      {
        q: "Can I play puzzle games without a timer?",
        a: "Yes. Many puzzle games have no timer, so you can take as long as you like.",
      },
    ],
  },
  racing: {
    intro:
      "Pick a car, hit the gas and beat the clock. Play free racing games in your browser on any device, with nothing to download.",
    body: [
      "Racing games on BerryBlue range from quick drift challenges to lap-based races against the clock. Some are about speed, some about careful driving, and some about doing stunts. You can find a style that suits you in a minute or two.",
      "On desktop, racing games usually use the arrow keys or WASD, and on phones they use tilt or on-screen buttons. Brake before a sharp corner instead of during it, and learn the track on the first lap so the later laps are faster.",
    ],
    faqs: [
      {
        q: "Are racing games on BerryBlue free?",
        a: "Yes. Every game is free to play in your browser, with no download and no sign-up.",
      },
      {
        q: "Can I play racing games on my phone?",
        a: "Most work on phones and tablets. Check the device icons on each game page.",
      },
    ],
  },
  sports: {
    intro:
      "Play free sports games in your browser, from quick matches to score challenges, on your phone, tablet or computer.",
    body: [
      "Sports games turn football, basketball, cricket, golf and more into short rounds you can finish in a few minutes. Some are about scoring as much as you can, and others are full matches against the computer.",
      "Controls are usually a click or a swipe to aim and a button to shoot or hit. Aim for timing rather than power: a well-timed shot is better than a hard one. Play a game a few times to learn how the ball reacts.",
    ],
    faqs: [
      {
        q: "Which sports can I play?",
        a: "The list changes as new games are added. Browse the page above to see what is available now.",
      },
      {
        q: "Do I need to know the rules of the sport?",
        a: "No. Each game explains how to play before you start.",
      },
    ],
  },
  strategy: {
    intro:
      "Plan ahead, use your resources well and outsmart your opponent. Free strategy games that run in your browser, with no download needed.",
    body: [
      "Strategy games reward planning. You might build a base, defend a tower or move units across a map, and each choice affects what happens next. Rounds are slower than in action games, so you have time to think.",
      "Most strategy games use the mouse or touch screen. Start by spending your first resources on things that give you more resources later, and do not spread your defence too thin. If a level is too hard, replay it and try a different order.",
    ],
    faqs: [
      {
        q: "Are strategy games hard?",
        a: "The first levels are usually easy and get harder step by step, so you can learn as you play.",
      },
      {
        q: "How long does a strategy game take?",
        a: "Most levels take 5 to 15 minutes.",
      },
    ],
  },
  word: {
    intro:
      "Spell it, guess it, find it. Free word games to stretch your vocabulary, playable in your browser on any device.",
    body: [
      "Word games mix spelling, guessing and pattern spotting. You might find hidden words in a grid, fill in a crossword or unscramble letters. They are a calm way to practise vocabulary.",
      "Most word games use a keyboard on desktop and a touch keyboard on phones. Start with common letters like vowels and S, T and R, and look for short words before you try long ones. Short, regular play is the best way to improve.",
    ],
    faqs: [
      {
        q: "Are word games only in English?",
        a: "Most games on BerryBlue use English words. Check the game page for details.",
      },
      {
        q: "Can children play word games?",
        a: "Yes. Many word games are simple enough for children, and there are harder ones for adults.",
      },
    ],
  },
};

export function getCategoryContent(slug: string): CategoryContent | null {
  return content[slug] ?? null;
}

export function getCategoryIntro(slug: string): string | null {
  return content[slug]?.intro ?? null;
}

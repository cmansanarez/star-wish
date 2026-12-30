/* ------------------------------------------------------------------
   A Wish in the Stars: everything you might want to personalize.
   Edit, save, refresh. This file is copied into dist/ as is, so you
   can also change it there without rebuilding.
   ------------------------------------------------------------------ */
window.CARD = {
  // Leave name empty for a card anyone can open. A name in the link wins:
  //   https://your-site.example/?name=Ada
  name: '',
  greeting: 'Happy birthday!',
  greetingWithName: 'Happy birthday, {name}!',
  invitation: 'Your fortune is written in the stars.',
  button: 'Read my stars',
  signature: 'Made with love, just for you. - Cam + Tan',

  // Models live in the assets folder. Replace a file and keep its name, or
  // point to a new name here. Every model is centered and scaled to fit.
  //   rotation  [x, y, z] in degrees. Leave it out to stand flat models up
  //             automatically. If you see the back of the hand, try [0, 180, 0].
  //   scale     1 fits the space; 1.1 is a little larger.
  models: {
    hand: { file: 'assets/hand.glb', scale: 1 },
    // Fewer than eight designs is fine: list what you have and they repeat
    // at different angles and sizes.
    stars: [
      { file: 'assets/star-1.glb' },
      { file: 'assets/star-2.glb' },
      { file: 'assets/star-3.glb' },
      { file: 'assets/star-4.glb' },
      { file: 'assets/star-5.glb' },
      { file: 'assets/star-6.glb' },
      { file: 'assets/star-7.glb' },
      { file: 'assets/star-8.glb' }
    ]
  },

  // Three cards per reading, in this order. Each draws one fortune at random
  // and avoids repeats until its list runs out. Keep them under ~110 characters.
  reading: [
    {
      theme: 'A gift you carry',
      fortunes: [
        'Rooms get warmer when you walk in. Science can’t explain it. The stars can.',
        'You laugh with your whole face. Half the sky learned to twinkle by watching.',
        'You remember the small things, and it makes people feel ten feet tall.',
        'Your curiosity has its own gravity. Good stories keep falling into orbit.',
        'You can turn an ordinary Tuesday into something worth retelling.',
        'You give excellent hugs, even the kind that travel by phone.',
        'People feel braver standing next to you. Keep standing there.',
        'You carry a pocketful of calm. Share it freely. It refills overnight.'
      ]
    },
    {
      theme: 'An adventure ahead',
      fortunes: [
        'A road you’ve never noticed is about to look interesting. Pack snacks.',
        'A new friend is on the way, and they already think you’re funny.',
        'The thing you’ve been putting off turns out to be the fun part.',
        'You will get happily lost and find the best meal of the year.',
        'An unexpected yes is coming. Keep one hand free to catch it.',
        'You’ll try something new, wobble a little, and love it anyway.',
        'A small trip will leave you with a big story. Bring a good coat.',
        'You will soon learn a trick that impresses at least one dog.'
      ]
    },
    {
      theme: 'A wish for you',
      fortunes: [
        'May your cake be generous and your company even better.',
        'May this year hand you more reasons to dance in the kitchen.',
        'May your pockets hold good surprises and your days hold room for them.',
        'May the people you love be close, loud, and slightly off-key.',
        'May every star you touched today keep a light on for you.',
        'May you feel exactly as loved as you are, which is a lot.',
        'May your best day this year be one you never saw coming.',
        'May you sleep well, laugh often, and always get the corner piece.'
      ]
    }
  ]
};

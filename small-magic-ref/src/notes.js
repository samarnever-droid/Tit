// What the wizard wrote in the margins of his book of spells (book.js sets it on the page).
//
// The book is his notebook. He made these spells and has lived with what they do: so beside his study of each there
// is what he tried to call it, what it cost him, and what he would rather you did not do. He cannot leave a page
// alone. A spell with nothing here has a clean page: he has not got round to it.
//
//   tried   names he tried for it and struck out, each with what he thought of it afterwards
//   warn    his warning, in red chalk, underlined three times; `after`, what he added under it in ink
//   stuck   a doodle beside that
//   pet     a doodle by his drawing, with a word for it and an arrow to where it happened
//   red     a second thought, in red chalk
//   count   a tally he keeps: of what, how many so far (none: he writes "none."), and a word after it if he has one
//   gold    a note in the ink that glows
//   side    what he wrote up the edge of the page, in the blue ink he uses when he is cross with himself
//   then    a step he has added to how it is cast
//   foot    at the foot of his drawing: a doodle and a word
//   paws    where the cat walked over the page before it was dry, and what he says of that
//   blot    a blot of ink he has given a face: what he calls it
//   by      beside the spell's name in his list: a word (`say`), a mark (`mark`: 'star'), and `arrow` if it points
//           at the spell; `ink`: 'red', 'blue' or his usual brown
//
// The doodles are the pictures in public/book/doodle-*.webp: hen, bucket, cat, tea, wizard, snail, frog, quill,
// cottage, hand, moon, plant.
export const NOTES = {
  fire: {
    tried: [['Hot Ball', 'no.'], ['Fwoosh', 'NO.']],
    warn: 'NOT at the hedge!!', after: '(there is no hedge now.)',
    pet: ['quill', 'was my good quill.'],
    red: 'it sets light to what will burn. everything will burn.',
    count: ['hats lost:', 4],
    gold: 'warm. keep it away from the book.',
    side: 'note to self: buy a bucket. (see Singularity.)',
    then: 'then stamp on it.',
    foot: ['tea', 'boils tea. eventually.'],
  },
  frost: {
    tried: [['Brr', 'no.'], ['Cold Pour', 'no.']],
    warn: 'NOT on the stairs!!', after: '(twice.)',
    pet: ['frog', 'he was in the pond. he did not mind.'],
    red: 'the duck was fine. the duck is ALWAYS fine.',
    count: ['falls on the ice:', 6],
    gold: 'puts out Fire. ask me how I know.',
    side: 'do not lick the staff. do not ask.',
    then: 'then walk slowly.',
    paws: 'the cat slid.',
  },
  wind: {
    tried: [['Big Puff', 'no.'], ['Huff', 'no.']],
    warn: 'NOT on washing day!!', after: '(the robes are in the next valley.)',
    pet: ['hen', 'hen. airborne.'],
    red: 'it drives fire on. do NOT help Fire.',
    count: ['hats lost:', 9],
    gold: 'smells of somewhere else.',
    side: 'note to self: nail the hat on.',
    then: 'then hold your hat.',
    foot: ['wizard', 'me, after my hat.'],
  },
  growth: {
    tried: [['Sorry', 'too honest.'], ['Undo', 'no.']],
    warn: 'NOT in the house!!', after: '(the kitchen is a meadow now.)',
    pet: ['plant', 'was a seed at breakfast.'],
    red: 'it brings back what was burnt. that is why I have it.',
    count: ['things put right:', 3],
    gold: 'the flowers hum. a different tune.',
    side: 'the snail approves. the snail approves of nothing else.',
    then: 'then say sorry.',
    foot: ['snail', 'he lives here now.'],
    blot: 'Gerald.',
  },
  explosion: {
    tried: [['Boom', 'too small a word.'], ['The Loud One', 'NO.']],
    warn: 'COUNT TO THREE. THEN RUN.', after: '(I counted to two.)',
    pet: ['hen', 'hen. deaf now.'],
    red: 'the keep was there on Tuesday.',
    count: ['eyebrows left:', 0],
    gold: 'the circles are the pretty part.',
    side: 'let go sooner and it comes to nothing. so do NOT sneeze.',
    then: 'then run. further.',
    foot: ['wizard', 'me. further.'],
    by: { say: '!!', ink: 'red', big: true },
  },
  singularity: {
    tried: [['The Nothing', 'no.'], ['Hungry Dot', 'no.']],
    warn: 'DO NOT LOOK IN.', after: '(it looks back.)',
    pet: ['bucket', 'the bucket.'],
    red: 'it took the well. and the bucket. and Tuesday.',
    count: ['taken so far:', 13],
    gold: 'it is not hungry. it is just rude.',
    side: 'let go BEFORE it is full. I do not know what full is.',
    then: 'then count the hens.',
    foot: ['snail', 'the snail saw everything.'],
    blot: 'Gerald.',
  },
  tornado: {
    tried: [['Big Wind', 'no.'], ['The Twirler', 'NO.']],
    warn: 'NOT near the cottage!!', after: '(there is no cottage now.)', stuck: 'cottage',
    pet: ['hen', 'hen. cross.'],
    red: 'it follows the staff. do NOT scratch your nose.',
    count: ['hens aloft:', 7],
    gold: 'it hums at night.',
    side: 'note to self: tie down the shed. and the cat.',
    then: 'then run.',
    foot: ['wizard', 'me, leaving.'],
    paws: 'the cat walked in it.',
    blot: 'Gerald.',
    by: { say: 'my favourite', ink: 'blue', arrow: true },
  },
  time: {
    tried: [['Wait', 'no.'], ['Again', 'again.'], ['Again', 'stop it.']],
    warn: 'WIND IT BACK. SAY NOTHING.', after: '(nobody saw. nobody will.)',
    pet: ['hen', 'the hens remember.'],
    red: 'everything stops. the tea stays hot. USE THIS.',
    count: ['Tuesdays this week:', 4],
    gold: 'I wrote this page tomorrow.',
    side: 'if you can read this I have not wound back far enough.',
    then: 'then act natural.',
    foot: ['tea', 'still warm.'],
    blot: 'Gerald. (again.)',
    by: { say: 'again? again.' },
  },
  cleave: {
    tried: [['The Line', 'too modest.'], ['Snip', 'NO.']],
    warn: 'MEASURE TWICE.', after: '(I measured once.)',
    pet: ['quill', 'my quill. both of it.'],
    red: 'the hill came off whole. it is in the stream now.',
    count: ['things in two:', 11],
    gold: 'the line is the quiet part.',
    side: 'never draw it toward the bo',
    then: 'then step back.',
    paws: 'the cat is fine. I checked. twice.',
    by: { mark: 'star', ink: 'red' },
  },
  zenith: {
    tried: [['Small Sun', 'it was not.'], ['Noon', 'NO.']],
    warn: 'do NOT look down.', after: '(I looked down.)',
    pet: ['hen', 'hen. came too.'],
    red: 'it carries you UP. nobody wrote how you get down.',
    count: ['good landings:', 2],
    gold: 'warm. keep your hat on. no. take it off.',
    side: 'note to self: let go BEFORE the clouds.',
    then: 'then mind the landing.',
    foot: ['wizard', 'me, coming down.'],
  },
  doom: {
    tried: [['Oops', 'too honest.'], ['The End', 'it was not. somehow.']],
    warn: 'DO NOT SAY IT.', after: '(I said it.)',
    pet: ['hen', 'hen. went up. came back cross.'],
    red: 'everything goes up. then it is all back. NOBODY knows why.',
    count: ['times I meant it:', 0],
    gold: 'said quietly, it is worse.',
    side: 'the other wizard still will not speak to me.',
    then: 'then act surprised.',
    foot: ['wizard', 'me, falling back in.'],
    by: { say: 'do not.', ink: 'red' },
  },
  gather: {
    tried: [['Moon', 'no.'], ['The Big Lift', 'no.']],
    warn: 'do NOT stand under it.', after: '(the hill is shorter now.)',
    pet: ['moon', 'NOT this. this is the moon.'],
    red: 'it wants the meadow. give it SOME of the meadow.',
    count: ['hills left:', 2, '(was 5)'],
    gold: 'put the meadow BACK after.',
    side: 'the sun wants it back. give it back. slowly.',
    then: 'then run. far.',
    foot: ['plant', 'saved this.'],
  },
};

// And in his list of them all: what is at the foot of each page of it, turn about (a doodle, what he wrote by it in
// red chalk, and a smaller word under that).
export const FEET = [
  { doodle: 'bucket', hand: true, say: 'LOST: one bucket.', small: '(see Singularity)' },
  { doodle: 'frog', say: 'NOT mine.', small: '(he will not leave.)' },
  { doodle: 'snail', say: 'still on page one.', small: '(give him time.)' },
  { doodle: 'tea', say: 'tea. then magic.', small: '(never the other way.)' },
];

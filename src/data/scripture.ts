// World English Bible (public domain). tests/unit/content.test.ts checks every line against the
// `world-english-bible` package, so never paraphrase here: only cut whole phrases from the ends.
export interface Verse {
  book: 'luke' | 'john' | 'acts';
  label: string;
  chapter: number;
  /** Whose words these are, if the card quotes someone. */
  speaker?: 'jesus' | 'peter' | 'andrew';
  /** One entry per verse, in order, joined with a space on screen. */
  parts: ReadonlyArray<{ verse: number; text: string }>;
}

const v = (book: Verse['book'], label: string, chapter: number, ...parts: Array<[number, string]>): Verse => ({
  book, label, chapter, parts: parts.map(([verse, text]) => ({ verse, text })),
});

const said = (speaker: NonNullable<Verse['speaker']>, verse: Verse): Verse => ({ ...verse, speaker });

export const VERSES = {
  deep: said('jesus', v('luke', 'Luke 5:4', 5, [4, '“Put out into the deep, and let down your nets for a catch.”'])),
  atYourWord: said('peter', v('luke', 'Luke 5:5', 5, [5, '“Master, we worked all night, and took nothing; but at your word I will let down the net.”'])),
  greatCatch: v('luke', 'Luke 5:6', 5, [6, 'When they had done this, they caught a great multitude of fish, and their net was breaking.']),
  atHisKnees: v('luke', 'Luke 5:8', 5, [8, 'But Simon Peter, when he saw it, fell down at Jesus’ knees, saying, “Depart from me, for I am a sinful man, Lord.”']),
  dontBeAfraid: said('jesus', v('luke', 'Luke 5:10', 5, [10, '“Don’t be afraid. From now on you will be catching people alive.”'])),
  followed: v('luke', 'Luke 5:11', 5, [11, 'When they had brought their boats to land, they left everything, and followed him.']),
  fiveLoaves: said('andrew', v('john', 'John 6:9', 6, [9, '“There is a boy here who has five barley loaves and two fish, but what are these among so many?”'])),
  thanks: v('john', 'John 6:11', 6, [11, 'Jesus took the loaves; and having given thanks, he distributed to the disciples, and the disciples to those who were sitting down; likewise also of the fish as much as they desired.']),
  gather: said('jesus', v('john', 'John 6:12', 6, [12, '“Gather up the broken pieces which are left over, that nothing be lost.”'])),
  twelveBaskets: v('john', 'John 6:13', 6, [13, 'So they gathered them up, and filled twelve baskets with broken pieces from the five barley loaves, which were left over by those who had eaten.']),
  onePlace: v('acts', 'Acts 2:1–2', 2,
    [1, 'Now when the day of Pentecost had come, they were all with one accord in one place.'],
    [2, 'Suddenly there came from the sky a sound like the rushing of a mighty wind, and it filled all the house where they were sitting.']),
  tongues: v('acts', 'Acts 2:3–4', 2,
    [3, 'Tongues like fire appeared and were distributed to them, and one sat on each of them.'],
    [4, 'They were all filled with the Holy Spirit, and began to speak with other languages, as the Spirit gave them the ability to speak.']),
  whoever: said('peter', v('acts', 'Acts 2:21', 2, [21, 'It will be that whoever will call on the name of the Lord will be saved.'])),
  threeThousand: v('acts', 'Acts 2:41', 2, [41, 'Then those who gladly received his word were baptized. There were added that day about three thousand souls.']),
  boldness: v('acts', 'Acts 4:31', 4, [31, 'When they had prayed, the place was shaken where they were gathered together. They were all filled with the Holy Spirit, and they spoke the word of God with boldness.']),
  everyNation: said('peter', v('acts', 'Acts 10:34–35', 10,
    [34, '“Truly I perceive that God doesn’t show favoritism;'],
    [35, 'but in every nation he who fears him and works righteousness is acceptable to him.'])),
  spiritFell: v('acts', 'Acts 10:44', 10, [44, 'While Peter was still speaking these words, the Holy Spirit fell on all those who heard the word.']),
  atHome: v('acts', 'Acts 2:46–47', 2,
    [46, 'breaking bread at home, they took their food with gladness and singleness of heart,'],
    [47, 'praising God, and having favor with all the people. The Lord added to the assembly day by day those who were being saved.']),
  angel: v('acts', 'Acts 12:7', 12, [7, 'And behold, an angel of the Lord stood by him, and a light shone in the cell. He struck Peter on the side, and woke him up, saying, “Stand up quickly!” His chains fell off his hands.']),
  ironGate: v('acts', 'Acts 12:10', 12, [10, 'When they were past the first and the second guard, they came to the iron gate that leads into the city, which opened to them by itself. They went out, and went down one street, and immediately the angel departed from him.']),
  rhoda: v('acts', 'Acts 12:13–14', 12,
    [13, 'When Peter knocked at the door of the gate, a servant girl named Rhoda came to answer.'],
    [14, 'When she recognized Peter’s voice, she didn’t open the gate for joy, but ran in, and reported that Peter was standing in front of the gate.']),
  ledOut: v('acts', 'Acts 12:16', 12, [16, 'But Peter continued knocking. When they had opened, they saw him, and were amazed.']),
} as const satisfies Record<string, Verse>;

export type VerseId = keyof typeof VERSES;

export const speakerOf = (id: VerseId | undefined): Verse['speaker'] => (id ? (VERSES[id] as Verse).speaker : undefined);

export const verseText = (id: VerseId): string => VERSES[id].parts.map((p) => p.text).join(' ');

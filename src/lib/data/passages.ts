// Sample passages for the preview reader and the landing page.
// Extracted unchanged from the project's planned corpus (thiagobodruk/bible, public-domain and open-licence texts):
// en_bsb, en_kjv, en_ylt98, he_wlc and grc_grctr. Whitespace is collapsed, stray spaces before punctuation are removed, and text is NFC-normalised; wording is unaltered.
// Generated file: regenerate from the corpus instead of editing verse text by hand.

import type { VerseLayout } from '#lib/layout.js';

// The sample passages carry BSB, KJV, YLT and one original; the live reader adds WEB, ASV and Darby.
export type TextId = 'bsb' | 'web' | 'kjv' | 'asv' | 'darby' | 'ylt' | 'wlc' | 'tr';

export interface Passage {
	id: string;
	book: string;
	short: string;
	chapter: number;
	from: number;
	to: number;
	testament: 'OT' | 'NT';
	text: Partial<Record<TextId, string[]>>;
	/** Where the BSB's paragraphs, poetry lines and headings start, for Read mode. Without it the
	 *  passage runs as one paragraph. */
	layout?: VerseLayout[];
}

export const passages: Passage[] = [
	{
		"id": "gen-1",
		"book": "Genesis",
		"short": "Gen",
		"chapter": 1,
		"from": 1,
		"to": 5,
		"testament": "OT",
		"text": {
			"bsb": [
				"In the beginning God created the heavens and the earth.",
				"Now the earth was formless and void, and darkness was over the surface of the deep. And the Spirit of God was hovering over the surface of the waters.",
				"And God said, \"Let there be light,\" and there was light.",
				"And God saw that the light was good, and He separated the light from the darkness.",
				"God called the light \"day,\" and the darkness He called \"night.\" And there was evening, and there was morning — the first day."
			],
			"kjv": [
				"In the beginning God created the heaven and the earth.",
				"And the earth was without form, and void; and darkness was upon the face of the deep. And the Spirit of God moved upon the face of the waters.",
				"And God said, Let there be light: and there was light.",
				"And God saw the light, that it was good: and God divided the light from the darkness.",
				"And God called the light Day, and the darkness he called Night. And the evening and the morning were the first day."
			],
			"ylt": [
				"In the beginning of God’s preparing the heavens and the earth —",
				"the earth hath existed waste and void, and darkness [is] on the face of the deep, and the Spirit of God fluttering on the face of the waters,",
				"and God saith, ‘Let light be;’ and light is.",
				"And God seeth the light that [it is] good, and God separateth between the light and the darkness,",
				"and God calleth to the light ‘Day,’ and to the darkness He hath called ‘Night;’ and there is an evening, and there is a morning — day one."
			],
			"wlc": [
				"בְּרֵאשִׁ֖ית בָּרָ֣א אֱלֹהִ֑ים אֵ֥ת הַשָּׁמַ֖יִם וְאֵ֥ת הָאָֽרֶץ׃",
				"וְהָאָ֗רֶץ הָיְתָ֥ה תֹ֨הוּ֙ וָבֹ֔הוּ וְחֹ֖שֶׁךְ עַל־פְּנֵ֣י תְה֑וֹם וְר֣וּחַ אֱלֹהִ֔ים מְרַחֶ֖פֶת עַל־פְּנֵ֥י הַמָּֽיִם׃",
				"וַיֹּ֥אמֶר אֱלֹהִ֖ים יְהִ֣י א֑וֹר וַֽיְהִי־אֽוֹר׃",
				"וַיַּ֧רְא אֱלֹהִ֛ים אֶת־הָא֖וֹר כִּי־ט֑וֹב וַיַּבְדֵּ֣ל אֱלֹהִ֔ים בֵּ֥ין הָא֖וֹר וּבֵ֥ין הַחֹֽשֶׁךְ׃",
				"וַיִּקְרָ֨א אֱלֹהִ֤ים ׀ לָאוֹר֙ י֔וֹם וְלַחֹ֖שֶׁךְ קָ֣רָא לָ֑יְלָה וַֽיְהִי־עֶ֥רֶב וַֽיְהִי־בֹ֖קֶר י֥וֹם אֶחָֽד׃ פ"
			]
		}
	},
	{
		"id": "ps-23",
		"book": "Psalms",
		"short": "Ps",
		"chapter": 23,
		"from": 1,
		"to": 6,
		"testament": "OT",
		"text": {
			"bsb": [
				"A Psalm of David. The LORD is my shepherd; I shall not want.",
				"He makes me lie down in green pastures; He leads me beside quiet waters.",
				"He restores my soul; He guides me in the paths of righteousness for the sake of His name.",
				"Even though I walk through the valley of the shadow of death, I will fear no evil, for You are with me; Your rod and Your staff, they comfort me.",
				"You prepare a table before me in the presence of my enemies. You anoint my head with oil; my cup overflows.",
				"Surely goodness and mercy will follow me all the days of my life, and I will dwell in the house of the LORD forever."
			],
			"kjv": [
				"The LORD is my shepherd; I shall not want.",
				"He maketh me to lie down in green pastures: he leadeth me beside the still waters.",
				"He restoreth my soul: he leadeth me in the paths of righteousness for his name’s sake.",
				"Yea, though I walk through the valley of the shadow of death, I will fear no evil: for thou art with me; thy rod and thy staff they comfort me.",
				"Thou preparest a table before me in the presence of mine enemies: thou anointest my head with oil; my cup runneth over.",
				"Surely goodness and mercy shall follow me all the days of my life: and I will dwell in the house of the LORD for ever."
			],
			"ylt": [
				"Jehovah [is] my shepherd, I do not lack,",
				"In pastures of tender grass He causeth me to lie down, By quiet waters He doth lead me.",
				"My soul He refresheth, He leadeth me in paths of righteousness, For His name’s sake,",
				"Also — when I walk in a valley of death-shade, I fear no evil, for Thou [art] with me, Thy rod and Thy staff — they comfort me.",
				"Thou arrangest before me a table, Over-against my adversaries, Thou hast anointed with oil my head, My cup is full!",
				"Only — goodness and kindness pursue me, All the days of my life, And my dwelling [is] in the house of Jehovah, For a length of days!"
			],
			"wlc": [
				"מִזְמ֥וֹר לְדָוִ֑ד יְהוָ֥ה רֹ֝עִ֗י לֹ֣א אֶחְסָֽר׃",
				"בִּנְא֣וֹת דֶּ֭שֶׁא יַרְבִּיצֵ֑נִי עַל־מֵ֖י מְנֻח֣וֹת יְנַהֲלֵֽנִי׃",
				"נַפְשִׁ֥י יְשׁוֹבֵ֑ב יַֽנְחֵ֥נִי בְמַעְגְּלֵי־צֶ֝֗דֶק לְמַ֣עַן שְׁמֽוֹ׃",
				"גַּ֤ם כִּֽי־אֵלֵ֨ךְ בְּגֵ֪יא צַלְמָ֡וֶת לֹא־אִ֘ירָ֤א רָ֗ע כִּי־אַתָּ֥ה עִמָּדִ֑י שִׁבְטְךָ֥ וּ֝מִשְׁעַנְתֶּ֗ךָ הֵ֣מָּה יְנַֽחֲמֻֽנִי׃",
				"תַּעֲרֹ֬ךְ לְפָנַ֨י ׀ שֻׁלְחָ֗ן נֶ֥גֶד צֹרְרָ֑י דִּשַּׁ֖נְתָּ בַשֶּׁ֥מֶן רֹ֝אשִׁ֗י כּוֹסִ֥י רְוָיָֽה׃",
				"אַ֤ךְ ׀ ט֤וֹב וָחֶ֣סֶד יִ֭רְדְּפוּנִי כָּל־יְמֵ֣י חַיָּ֑י וְשַׁבְתִּ֥י בְּבֵית־יְ֝הוָ֗ה לְאֹ֣רֶךְ יָמִֽים׃"
			]
		}
	},
	{
		"id": "isa-40",
		"book": "Isaiah",
		"short": "Isa",
		"chapter": 40,
		"from": 3,
		"to": 8,
		"testament": "OT",
		"text": {
			"bsb": [
				"A voice of one calling: \"Prepare the way for the LORD in the wilderness; make a straight highway for our God in the desert.",
				"Every valley shall be lifted up, and every mountain and hill made low; the uneven ground will become smooth, and the rugged land a plain.",
				"And the glory of the LORD will be revealed, and all humanity together will see it.\" For the mouth of the LORD has spoken.",
				"A voice says, \"Cry out!\" And I asked, \"What should I cry out?\" \"All flesh is like grass, and all its glory like the flowers of the field.",
				"The grass withers and the flowers fall when the breath of the LORD blows on them; indeed, the people are grass.",
				"The grass withers and the flowers fall, but the word of our God stands forever.\""
			],
			"kjv": [
				"The voice of him that crieth in the wilderness, Prepare ye the way of the LORD, make straight in the desert a highway for our God.",
				"Every valley shall be exalted, and every mountain and hill shall be made low: and the crooked shall be made straight, and the rough places plain:",
				"And the glory of the LORD shall be revealed, and all flesh shall see it together: for the mouth of the LORD hath spoken it.",
				"The voice said, Cry. And he said, What shall I cry? All flesh is grass, and all the goodliness thereof is as the flower of the field:",
				"The grass withereth, the flower fadeth: because the spirit of the LORD bloweth upon it: surely the people is grass.",
				"The grass withereth, the flower fadeth: but the word of our God shall stand for ever."
			],
			"ylt": [
				"A voice is crying — in a wilderness — Prepare ye the way of Jehovah, Make straight in a desert a highway to our God.",
				"Every valley is raised up, And every mountain and hill become low, And the crooked place hath become a plain, And the entangled places a valley.",
				"And revealed hath been the honour of Jehovah, And seen [it] have all flesh together, For the mouth of Jehovah hath spoken.",
				"A voice is saying, ‘Call,’ And he said, ‘What do I call?’ All flesh [is] grass, and all its goodliness [is] As a flower of the field:",
				"Withered hath grass, faded the flower, For the Spirit of Jehovah blew upon it, Surely the people [is] grass;",
				"Withered hath grass, faded the flower, But a word of our God riseth for ever."
			],
			"wlc": [
				"ק֣וֹל קוֹרֵ֔א בַּמִּדְבָּ֕ר פַּנּ֖וּ דֶּ֣רֶךְ יְהוָ֑ה יַשְּׁרוּ֙ בָּעֲרָבָ֔ה מְסִלָּ֖ה לֵאלֹהֵֽינוּ׃",
				"כָּל־גֶּיא֙ יִנָּשֵׂ֔א וְכָל־הַ֥ר וְגִבְעָ֖ה יִשְׁפָּ֑לוּ וְהָיָ֤ה הֶֽעָקֹב֙ לְמִישׁ֔וֹר וְהָרְכָסִ֖ים לְבִקְעָֽה׃",
				"וְנִגְלָ֖ה כְּב֣וֹד יְהוָ֑ה וְרָא֤וּ כָל־בָּשָׂר֙ יַחְדָּ֔ו כִּ֛י פִּ֥י יְהוָ֖ה דִּבֵּֽר׃ ס",
				"ק֚וֹל אֹמֵ֣ר קְרָ֔א וְאָמַ֖ר מָ֣ה אֶקְרָ֑א כָּל־הַבָּשָׂ֣ר חָצִ֔יר וְכָל־חַסְדּ֖וֹ כְּצִ֥יץ הַשָּׂדֶֽה׃",
				"יָבֵ֤שׁ חָצִיר֙ נָ֣בֵֽל צִ֔יץ כִּ֛י ר֥וּחַ יְהוָ֖ה נָ֣שְׁבָה בּ֑וֹ אָכֵ֥ן חָצִ֖יר הָעָֽם׃",
				"יָבֵ֥שׁ חָצִ֖יר נָ֣בֵֽל צִ֑יץ וּדְבַר־אֱלֹהֵ֖ינוּ יָק֥וּם לְעוֹלָֽם׃ ס"
			]
		}
	},
	{
		"id": "john-1",
		"book": "John",
		"short": "John",
		"chapter": 1,
		"from": 1,
		"to": 5,
		"testament": "NT",
		"text": {
			"bsb": [
				"In the beginning was the Word, and the Word was with God, and the Word was God.",
				"He was with God in the beginning.",
				"Through Him all things were made, and without Him nothing was made that has been made.",
				"In Him was life, and that life was the light of men.",
				"The Light shines in the darkness, and the darkness has not overcome it."
			],
			"kjv": [
				"In the beginning was the Word, and the Word was with God, and the Word was God.",
				"The same was in the beginning with God.",
				"All things were made by him; and without him was not any thing made that was made.",
				"In him was life; and the life was the light of men.",
				"And the light shineth in darkness; and the darkness comprehended it not."
			],
			"ylt": [
				"In the beginning was the Word, and the Word was with God, and the Word was God;",
				"this one was in the beginning with God;",
				"all things through him did happen, and without him happened not even one thing that hath happened.",
				"In him was life, and the life was the light of men,",
				"and the light in the darkness did shine, and the darkness did not perceive it."
			],
			"tr": [
				"Ἐν ἀρχῇ ἦν ὁ λόγος, καὶ ὁ λόγος ἦν πρὸς τὸν Θεόν, καὶ Θεὸς ἦν ὁ λόγος.",
				"Οὗτος ἦν ἐν ἀρχῇ πρὸς τὸν Θεόν.",
				"Πάντα δι᾿ αὐτοῦ ἐγένετο, καὶ χωρὶς αὐτοῦ ἐγένετο οὐδὲ ἓν ὃ γέγονεν.",
				"Ἐν αὐτῷ ζωὴ ἦν, καὶ ἡ ζωὴ ἦν τὸ φῶς τῶν ἀνθρώπων,",
				"καὶ τὸ φῶς ἐν τῇ σκοτίᾳ φαίνει, καὶ ἡ σκοτία αὐτὸ οὐ κατέλαβεν."
			]
		}
	}
];

/** Berean Standard Bible wording for the Scripture Echoes previews. */
export const echoVerses: Record<string, string> = {
	"Isaiah 40:3": "A voice of one calling: \"Prepare the way for the LORD in the wilderness; make a straight highway for our God in the desert.",
	"Malachi 3:1": "\"Behold, I will send My messenger, who will prepare the way before Me. Then the Lord whom you seek will suddenly come to His temple — the Messenger of the covenant, in whom you delight — see, He is coming,\" says the LORD of Hosts.",
	"Matthew 3:1–3": "In those days John the Baptist came, preaching in the wilderness of Judea and saying, \"Repent, for the kingdom of heaven is near.\" This is he who was spoken of through the prophet Isaiah: \"A voice of one calling in the wilderness, ‘Prepare the way for the Lord, make straight paths for Him.’\"",
	"Matthew 3:3": "This is he who was spoken of through the prophet Isaiah: \"A voice of one calling in the wilderness, ‘Prepare the way for the Lord, make straight paths for Him.’\"",
	"Mark 1:3": "\"A voice of one calling in the wilderness, ‘Prepare the way for the Lord, make straight paths for Him.’\"",
	"Luke 1:76": "And you, child, will be called a prophet of the Most High; for you will go on before the Lord to prepare the way for Him,",
	"Luke 3:4": "as it is written in the book of the words of Isaiah the prophet: \"A voice of one calling in the wilderness, ‘Prepare the way for the Lord, make straight paths for Him.",
	"John 1:23": "John replied in the words of Isaiah the prophet: \"I am a voice of one calling in the wilderness, ‘Make straight the way for the Lord.’\""
};

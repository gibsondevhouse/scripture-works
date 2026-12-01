// Robert Murray M'Cheyne's calendar for reading through the Bible in a year: "Daily Bread",
// issued to his congregation at St Peter's, Dundee, with its introduction dated 30 December 1842.
//
// Public domain. M'Cheyne died in 1843 and the calendar was published in 1842, so no copyright
// subsists anywhere. Only the readings (which chapters fall on which day) are taken here. None of a
// modern edition's text, layout, typography or modernised introduction is reproduced.
//
// Source used for the transcription: the readings as reprinted in Truth for Life's "Robert Murray
// M'Cheyne's Bible Reading Calendar" (2021), which reproduces the 1842 day-by-day readings
// (https://info.truthforlife.org/hubfs/Downloads/BibleReadingCalendar_Download2021.pdf).
// Each of the four columns was checked to run on through its books without a gap or a repeat.
// Book names follow this app's canon ('Song of Songs', 'Philippians'); 'Psalm' is kept for a
// single psalm as the calendar prints it. One misprint is corrected: the reprint gives Psalm
// 119:74–96 on 25 June, where the same part reads 119:73–96 on 28 October and 119:72 ends the
// part before. Every other reading is as printed.
//
// Shape: one entry per day from 1 January to 31 December (365 days; the calendar has no
// 29 February), each with the day's four readings in the calendar's own order:
//   [family reading 1, family reading 2, private reading 1, private reading 2]
// M'Cheyne's design reads the Old Testament once in the year and the New Testament and the Psalms
// twice. One placement departs from book order by design: Jeremiah 45 is read with Jeremiah 36
// (both from the fourth year of Jehoiakim), on 8 August.
//
// Split chapters. The calendar divides some chapters over consecutive days (Psalm 119 over seven
// days, Psalm 78, Luke 1, Exodus 12, Isaiah 9 and 10, Deuteronomy 28, Joshua 6, Judges 11,
// 2 Chronicles 6, Zechariah 13). The verse ranges are kept here as printed. Plans track whole
// chapters, so src/lib/plans/fixed.ts schedules a split chapter once, on the day that reads the
// larger share of its verses (the earlier day on a tie), and the other day's part is left out of
// that day's list. So Psalm 119 is scheduled on the last of its seven days, and Isaiah 8, 9 and 10
// fall on 10, 11 and 12 May.

export const MCHEYNE_SOURCE = {
	author: "Robert Murray M'Cheyne",
	title: 'Daily Bread: being a calendar for reading through the Word of God in a year',
	place: "St Peter's, Dundee",
	year: 1842,
	license: 'Public domain'
} as const;

export type McheyneDay = readonly [familyOne: string, familyTwo: string, privateOne: string, privateTwo: string];

// prettier-ignore
export const MCHEYNE_CALENDAR: readonly McheyneDay[] = [
	// January
	['Genesis 1', 'Matthew 1', 'Ezra 1', 'Acts 1'], // 1
	['Genesis 2', 'Matthew 2', 'Ezra 2', 'Acts 2'], // 2
	['Genesis 3', 'Matthew 3', 'Ezra 3', 'Acts 3'], // 3
	['Genesis 4', 'Matthew 4', 'Ezra 4', 'Acts 4'], // 4
	['Genesis 5', 'Matthew 5', 'Ezra 5', 'Acts 5'], // 5
	['Genesis 6', 'Matthew 6', 'Ezra 6', 'Acts 6'], // 6
	['Genesis 7', 'Matthew 7', 'Ezra 7', 'Acts 7'], // 7
	['Genesis 8', 'Matthew 8', 'Ezra 8', 'Acts 8'], // 8
	['Genesis 9, 10', 'Matthew 9', 'Ezra 9', 'Acts 9'], // 9
	['Genesis 11', 'Matthew 10', 'Ezra 10', 'Acts 10'], // 10
	['Genesis 12', 'Matthew 11', 'Nehemiah 1', 'Acts 11'], // 11
	['Genesis 13', 'Matthew 12', 'Nehemiah 2', 'Acts 12'], // 12
	['Genesis 14', 'Matthew 13', 'Nehemiah 3', 'Acts 13'], // 13
	['Genesis 15', 'Matthew 14', 'Nehemiah 4', 'Acts 14'], // 14
	['Genesis 16', 'Matthew 15', 'Nehemiah 5', 'Acts 15'], // 15
	['Genesis 17', 'Matthew 16', 'Nehemiah 6', 'Acts 16'], // 16
	['Genesis 18', 'Matthew 17', 'Nehemiah 7', 'Acts 17'], // 17
	['Genesis 19', 'Matthew 18', 'Nehemiah 8', 'Acts 18'], // 18
	['Genesis 20', 'Matthew 19', 'Nehemiah 9', 'Acts 19'], // 19
	['Genesis 21', 'Matthew 20', 'Nehemiah 10', 'Acts 20'], // 20
	['Genesis 22', 'Matthew 21', 'Nehemiah 11', 'Acts 21'], // 21
	['Genesis 23', 'Matthew 22', 'Nehemiah 12', 'Acts 22'], // 22
	['Genesis 24', 'Matthew 23', 'Nehemiah 13', 'Acts 23'], // 23
	['Genesis 25', 'Matthew 24', 'Esther 1', 'Acts 24'], // 24
	['Genesis 26', 'Matthew 25', 'Esther 2', 'Acts 25'], // 25
	['Genesis 27', 'Matthew 26', 'Esther 3', 'Acts 26'], // 26
	['Genesis 28', 'Matthew 27', 'Esther 4', 'Acts 27'], // 27
	['Genesis 29', 'Matthew 28', 'Esther 5', 'Acts 28'], // 28
	['Genesis 30', 'Mark 1', 'Esther 6', 'Romans 1'], // 29
	['Genesis 31', 'Mark 2', 'Esther 7', 'Romans 2'], // 30
	['Genesis 32', 'Mark 3', 'Esther 8', 'Romans 3'], // 31
	// February
	['Genesis 33', 'Mark 4', 'Esther 9, 10', 'Romans 4'], // 1
	['Genesis 34', 'Mark 5', 'Job 1', 'Romans 5'], // 2
	['Genesis 35, 36', 'Mark 6', 'Job 2', 'Romans 6'], // 3
	['Genesis 37', 'Mark 7', 'Job 3', 'Romans 7'], // 4
	['Genesis 38', 'Mark 8', 'Job 4', 'Romans 8'], // 5
	['Genesis 39', 'Mark 9', 'Job 5', 'Romans 9'], // 6
	['Genesis 40', 'Mark 10', 'Job 6', 'Romans 10'], // 7
	['Genesis 41', 'Mark 11', 'Job 7', 'Romans 11'], // 8
	['Genesis 42', 'Mark 12', 'Job 8', 'Romans 12'], // 9
	['Genesis 43', 'Mark 13', 'Job 9', 'Romans 13'], // 10
	['Genesis 44', 'Mark 14', 'Job 10', 'Romans 14'], // 11
	['Genesis 45', 'Mark 15', 'Job 11', 'Romans 15'], // 12
	['Genesis 46', 'Mark 16', 'Job 12', 'Romans 16'], // 13
	['Genesis 47', 'Luke 1:1–38', 'Job 13', '1 Corinthians 1'], // 14
	['Genesis 48', 'Luke 1:39–80', 'Job 14', '1 Corinthians 2'], // 15
	['Genesis 49', 'Luke 2', 'Job 15', '1 Corinthians 3'], // 16
	['Genesis 50', 'Luke 3', 'Job 16, 17', '1 Corinthians 4'], // 17
	['Exodus 1', 'Luke 4', 'Job 18', '1 Corinthians 5'], // 18
	['Exodus 2', 'Luke 5', 'Job 19', '1 Corinthians 6'], // 19
	['Exodus 3', 'Luke 6', 'Job 20', '1 Corinthians 7'], // 20
	['Exodus 4', 'Luke 7', 'Job 21', '1 Corinthians 8'], // 21
	['Exodus 5', 'Luke 8', 'Job 22', '1 Corinthians 9'], // 22
	['Exodus 6', 'Luke 9', 'Job 23', '1 Corinthians 10'], // 23
	['Exodus 7', 'Luke 10', 'Job 24', '1 Corinthians 11'], // 24
	['Exodus 8', 'Luke 11', 'Job 25, 26', '1 Corinthians 12'], // 25
	['Exodus 9', 'Luke 12', 'Job 27', '1 Corinthians 13'], // 26
	['Exodus 10', 'Luke 13', 'Job 28', '1 Corinthians 14'], // 27
	['Exodus 11, 12:1–21', 'Luke 14', 'Job 29', '1 Corinthians 15'], // 28
	// March
	['Exodus 12:22–51', 'Luke 15', 'Job 30', '1 Corinthians 16'], // 1
	['Exodus 13', 'Luke 16', 'Job 31', '2 Corinthians 1'], // 2
	['Exodus 14', 'Luke 17', 'Job 32', '2 Corinthians 2'], // 3
	['Exodus 15', 'Luke 18', 'Job 33', '2 Corinthians 3'], // 4
	['Exodus 16', 'Luke 19', 'Job 34', '2 Corinthians 4'], // 5
	['Exodus 17', 'Luke 20', 'Job 35', '2 Corinthians 5'], // 6
	['Exodus 18', 'Luke 21', 'Job 36', '2 Corinthians 6'], // 7
	['Exodus 19', 'Luke 22', 'Job 37', '2 Corinthians 7'], // 8
	['Exodus 20', 'Luke 23', 'Job 38', '2 Corinthians 8'], // 9
	['Exodus 21', 'Luke 24', 'Job 39', '2 Corinthians 9'], // 10
	['Exodus 22', 'John 1', 'Job 40', '2 Corinthians 10'], // 11
	['Exodus 23', 'John 2', 'Job 41', '2 Corinthians 11'], // 12
	['Exodus 24', 'John 3', 'Job 42', '2 Corinthians 12'], // 13
	['Exodus 25', 'John 4', 'Proverbs 1', '2 Corinthians 13'], // 14
	['Exodus 26', 'John 5', 'Proverbs 2', 'Galatians 1'], // 15
	['Exodus 27', 'John 6', 'Proverbs 3', 'Galatians 2'], // 16
	['Exodus 28', 'John 7', 'Proverbs 4', 'Galatians 3'], // 17
	['Exodus 29', 'John 8', 'Proverbs 5', 'Galatians 4'], // 18
	['Exodus 30', 'John 9', 'Proverbs 6', 'Galatians 5'], // 19
	['Exodus 31', 'John 10', 'Proverbs 7', 'Galatians 6'], // 20
	['Exodus 32', 'John 11', 'Proverbs 8', 'Ephesians 1'], // 21
	['Exodus 33', 'John 12', 'Proverbs 9', 'Ephesians 2'], // 22
	['Exodus 34', 'John 13', 'Proverbs 10', 'Ephesians 3'], // 23
	['Exodus 35', 'John 14', 'Proverbs 11', 'Ephesians 4'], // 24
	['Exodus 36', 'John 15', 'Proverbs 12', 'Ephesians 5'], // 25
	['Exodus 37', 'John 16', 'Proverbs 13', 'Ephesians 6'], // 26
	['Exodus 38', 'John 17', 'Proverbs 14', 'Philippians 1'], // 27
	['Exodus 39', 'John 18', 'Proverbs 15', 'Philippians 2'], // 28
	['Exodus 40', 'John 19', 'Proverbs 16', 'Philippians 3'], // 29
	['Leviticus 1', 'John 20', 'Proverbs 17', 'Philippians 4'], // 30
	['Leviticus 2, 3', 'John 21', 'Proverbs 18', 'Colossians 1'], // 31
	// April
	['Leviticus 4', 'Psalms 1, 2', 'Proverbs 19', 'Colossians 2'], // 1
	['Leviticus 5', 'Psalms 3, 4', 'Proverbs 20', 'Colossians 3'], // 2
	['Leviticus 6', 'Psalms 5, 6', 'Proverbs 21', 'Colossians 4'], // 3
	['Leviticus 7', 'Psalms 7, 8', 'Proverbs 22', '1 Thessalonians 1'], // 4
	['Leviticus 8', 'Psalm 9', 'Proverbs 23', '1 Thessalonians 2'], // 5
	['Leviticus 9', 'Psalm 10', 'Proverbs 24', '1 Thessalonians 3'], // 6
	['Leviticus 10', 'Psalms 11, 12', 'Proverbs 25', '1 Thessalonians 4'], // 7
	['Leviticus 11, 12', 'Psalms 13, 14', 'Proverbs 26', '1 Thessalonians 5'], // 8
	['Leviticus 13', 'Psalms 15, 16', 'Proverbs 27', '2 Thessalonians 1'], // 9
	['Leviticus 14', 'Psalm 17', 'Proverbs 28', '2 Thessalonians 2'], // 10
	['Leviticus 15', 'Psalm 18', 'Proverbs 29', '2 Thessalonians 3'], // 11
	['Leviticus 16', 'Psalm 19', 'Proverbs 30', '1 Timothy 1'], // 12
	['Leviticus 17', 'Psalms 20, 21', 'Proverbs 31', '1 Timothy 2'], // 13
	['Leviticus 18', 'Psalm 22', 'Ecclesiastes 1', '1 Timothy 3'], // 14
	['Leviticus 19', 'Psalms 23, 24', 'Ecclesiastes 2', '1 Timothy 4'], // 15
	['Leviticus 20', 'Psalm 25', 'Ecclesiastes 3', '1 Timothy 5'], // 16
	['Leviticus 21', 'Psalms 26, 27', 'Ecclesiastes 4', '1 Timothy 6'], // 17
	['Leviticus 22', 'Psalms 28, 29', 'Ecclesiastes 5', '2 Timothy 1'], // 18
	['Leviticus 23', 'Psalm 30', 'Ecclesiastes 6', '2 Timothy 2'], // 19
	['Leviticus 24', 'Psalm 31', 'Ecclesiastes 7', '2 Timothy 3'], // 20
	['Leviticus 25', 'Psalm 32', 'Ecclesiastes 8', '2 Timothy 4'], // 21
	['Leviticus 26', 'Psalm 33', 'Ecclesiastes 9', 'Titus 1'], // 22
	['Leviticus 27', 'Psalm 34', 'Ecclesiastes 10', 'Titus 2'], // 23
	['Numbers 1', 'Psalm 35', 'Ecclesiastes 11', 'Titus 3'], // 24
	['Numbers 2', 'Psalm 36', 'Ecclesiastes 12', 'Philemon 1'], // 25
	['Numbers 3', 'Psalm 37', 'Song of Songs 1', 'Hebrews 1'], // 26
	['Numbers 4', 'Psalm 38', 'Song of Songs 2', 'Hebrews 2'], // 27
	['Numbers 5', 'Psalm 39', 'Song of Songs 3', 'Hebrews 3'], // 28
	['Numbers 6', 'Psalms 40, 41', 'Song of Songs 4', 'Hebrews 4'], // 29
	['Numbers 7', 'Psalms 42, 43', 'Song of Songs 5', 'Hebrews 5'], // 30
	// May
	['Numbers 8', 'Psalm 44', 'Song of Songs 6', 'Hebrews 6'], // 1
	['Numbers 9', 'Psalm 45', 'Song of Songs 7', 'Hebrews 7'], // 2
	['Numbers 10', 'Psalms 46, 47', 'Song of Songs 8', 'Hebrews 8'], // 3
	['Numbers 11', 'Psalm 48', 'Isaiah 1', 'Hebrews 9'], // 4
	['Numbers 12, 13', 'Psalm 49', 'Isaiah 2', 'Hebrews 10'], // 5
	['Numbers 14', 'Psalm 50', 'Isaiah 3, 4', 'Hebrews 11'], // 6
	['Numbers 15', 'Psalm 51', 'Isaiah 5', 'Hebrews 12'], // 7
	['Numbers 16', 'Psalms 52, 53, 54', 'Isaiah 6', 'Hebrews 13'], // 8
	['Numbers 17, 18', 'Psalm 55', 'Isaiah 7', 'James 1'], // 9
	['Numbers 19', 'Psalms 56, 57', 'Isaiah 8, 9:1–7', 'James 2'], // 10
	['Numbers 20', 'Psalms 58, 59', 'Isaiah 9:8–21, 10:1–4', 'James 3'], // 11
	['Numbers 21', 'Psalms 60, 61', 'Isaiah 10:5–34', 'James 4'], // 12
	['Numbers 22', 'Psalms 62, 63', 'Isaiah 11, 12', 'James 5'], // 13
	['Numbers 23', 'Psalms 64, 65', 'Isaiah 13', '1 Peter 1'], // 14
	['Numbers 24', 'Psalms 66, 67', 'Isaiah 14', '1 Peter 2'], // 15
	['Numbers 25', 'Psalm 68', 'Isaiah 15', '1 Peter 3'], // 16
	['Numbers 26', 'Psalm 69', 'Isaiah 16', '1 Peter 4'], // 17
	['Numbers 27', 'Psalms 70, 71', 'Isaiah 17, 18', '1 Peter 5'], // 18
	['Numbers 28', 'Psalm 72', 'Isaiah 19, 20', '2 Peter 1'], // 19
	['Numbers 29', 'Psalm 73', 'Isaiah 21', '2 Peter 2'], // 20
	['Numbers 30', 'Psalm 74', 'Isaiah 22', '2 Peter 3'], // 21
	['Numbers 31', 'Psalms 75, 76', 'Isaiah 23', '1 John 1'], // 22
	['Numbers 32', 'Psalm 77', 'Isaiah 24', '1 John 2'], // 23
	['Numbers 33', 'Psalm 78:1–37', 'Isaiah 25', '1 John 3'], // 24
	['Numbers 34', 'Psalm 78:38–72', 'Isaiah 26', '1 John 4'], // 25
	['Numbers 35', 'Psalm 79', 'Isaiah 27', '1 John 5'], // 26
	['Numbers 36', 'Psalm 80', 'Isaiah 28', '2 John 1'], // 27
	['Deuteronomy 1', 'Psalms 81, 82', 'Isaiah 29', '3 John 1'], // 28
	['Deuteronomy 2', 'Psalms 83, 84', 'Isaiah 30', 'Jude 1'], // 29
	['Deuteronomy 3', 'Psalm 85', 'Isaiah 31', 'Revelation 1'], // 30
	['Deuteronomy 4', 'Psalms 86, 87', 'Isaiah 32', 'Revelation 2'], // 31
	// June
	['Deuteronomy 5', 'Psalm 88', 'Isaiah 33', 'Revelation 3'], // 1
	['Deuteronomy 6', 'Psalm 89', 'Isaiah 34', 'Revelation 4'], // 2
	['Deuteronomy 7', 'Psalm 90', 'Isaiah 35', 'Revelation 5'], // 3
	['Deuteronomy 8', 'Psalm 91', 'Isaiah 36', 'Revelation 6'], // 4
	['Deuteronomy 9', 'Psalms 92, 93', 'Isaiah 37', 'Revelation 7'], // 5
	['Deuteronomy 10', 'Psalm 94', 'Isaiah 38', 'Revelation 8'], // 6
	['Deuteronomy 11', 'Psalms 95, 96', 'Isaiah 39', 'Revelation 9'], // 7
	['Deuteronomy 12', 'Psalms 97, 98', 'Isaiah 40', 'Revelation 10'], // 8
	['Deuteronomy 13, 14', 'Psalms 99, 100, 101', 'Isaiah 41', 'Revelation 11'], // 9
	['Deuteronomy 15', 'Psalm 102', 'Isaiah 42', 'Revelation 12'], // 10
	['Deuteronomy 16', 'Psalm 103', 'Isaiah 43', 'Revelation 13'], // 11
	['Deuteronomy 17', 'Psalm 104', 'Isaiah 44', 'Revelation 14'], // 12
	['Deuteronomy 18', 'Psalm 105', 'Isaiah 45', 'Revelation 15'], // 13
	['Deuteronomy 19', 'Psalm 106', 'Isaiah 46', 'Revelation 16'], // 14
	['Deuteronomy 20', 'Psalm 107', 'Isaiah 47', 'Revelation 17'], // 15
	['Deuteronomy 21', 'Psalms 108, 109', 'Isaiah 48', 'Revelation 18'], // 16
	['Deuteronomy 22', 'Psalms 110, 111', 'Isaiah 49', 'Revelation 19'], // 17
	['Deuteronomy 23', 'Psalms 112, 113', 'Isaiah 50', 'Revelation 20'], // 18
	['Deuteronomy 24', 'Psalms 114, 115', 'Isaiah 51', 'Revelation 21'], // 19
	['Deuteronomy 25', 'Psalm 116', 'Isaiah 52', 'Revelation 22'], // 20
	['Deuteronomy 26', 'Psalms 117, 118', 'Isaiah 53', 'Matthew 1'], // 21
	['Deuteronomy 27, 28:1–19', 'Psalm 119:1–24', 'Isaiah 54', 'Matthew 2'], // 22
	['Deuteronomy 28:20–68', 'Psalm 119:25–48', 'Isaiah 55', 'Matthew 3'], // 23
	['Deuteronomy 29', 'Psalm 119:49–72', 'Isaiah 56', 'Matthew 4'], // 24
	['Deuteronomy 30', 'Psalm 119:73–96', 'Isaiah 57', 'Matthew 5'], // 25
	['Deuteronomy 31', 'Psalm 119:97–120', 'Isaiah 58', 'Matthew 6'], // 26
	['Deuteronomy 32', 'Psalm 119:121–144', 'Isaiah 59', 'Matthew 7'], // 27
	['Deuteronomy 33, 34', 'Psalm 119:145–176', 'Isaiah 60', 'Matthew 8'], // 28
	['Joshua 1', 'Psalms 120, 121, 122', 'Isaiah 61', 'Matthew 9'], // 29
	['Joshua 2', 'Psalms 123, 124, 125', 'Isaiah 62', 'Matthew 10'], // 30
	// July
	['Joshua 3', 'Psalms 126, 127, 128', 'Isaiah 63', 'Matthew 11'], // 1
	['Joshua 4', 'Psalms 129, 130, 131', 'Isaiah 64', 'Matthew 12'], // 2
	['Joshua 5, 6:1–5', 'Psalms 132, 133, 134', 'Isaiah 65', 'Matthew 13'], // 3
	['Joshua 6:6–27', 'Psalms 135, 136', 'Isaiah 66', 'Matthew 14'], // 4
	['Joshua 7', 'Psalms 137, 138', 'Jeremiah 1', 'Matthew 15'], // 5
	['Joshua 8', 'Psalm 139', 'Jeremiah 2', 'Matthew 16'], // 6
	['Joshua 9', 'Psalms 140, 141', 'Jeremiah 3', 'Matthew 17'], // 7
	['Joshua 10', 'Psalms 142, 143', 'Jeremiah 4', 'Matthew 18'], // 8
	['Joshua 11', 'Psalm 144', 'Jeremiah 5', 'Matthew 19'], // 9
	['Joshua 12, 13', 'Psalm 145', 'Jeremiah 6', 'Matthew 20'], // 10
	['Joshua 14, 15', 'Psalms 146, 147', 'Jeremiah 7', 'Matthew 21'], // 11
	['Joshua 16, 17', 'Psalm 148', 'Jeremiah 8', 'Matthew 22'], // 12
	['Joshua 18, 19', 'Psalms 149, 150', 'Jeremiah 9', 'Matthew 23'], // 13
	['Joshua 20, 21', 'Acts 1', 'Jeremiah 10', 'Matthew 24'], // 14
	['Joshua 22', 'Acts 2', 'Jeremiah 11', 'Matthew 25'], // 15
	['Joshua 23', 'Acts 3', 'Jeremiah 12', 'Matthew 26'], // 16
	['Joshua 24', 'Acts 4', 'Jeremiah 13', 'Matthew 27'], // 17
	['Judges 1', 'Acts 5', 'Jeremiah 14', 'Matthew 28'], // 18
	['Judges 2', 'Acts 6', 'Jeremiah 15', 'Mark 1'], // 19
	['Judges 3', 'Acts 7', 'Jeremiah 16', 'Mark 2'], // 20
	['Judges 4', 'Acts 8', 'Jeremiah 17', 'Mark 3'], // 21
	['Judges 5', 'Acts 9', 'Jeremiah 18', 'Mark 4'], // 22
	['Judges 6', 'Acts 10', 'Jeremiah 19', 'Mark 5'], // 23
	['Judges 7', 'Acts 11', 'Jeremiah 20', 'Mark 6'], // 24
	['Judges 8', 'Acts 12', 'Jeremiah 21', 'Mark 7'], // 25
	['Judges 9', 'Acts 13', 'Jeremiah 22', 'Mark 8'], // 26
	['Judges 10, 11:1–11', 'Acts 14', 'Jeremiah 23', 'Mark 9'], // 27
	['Judges 11:12–40', 'Acts 15', 'Jeremiah 24', 'Mark 10'], // 28
	['Judges 12', 'Acts 16', 'Jeremiah 25', 'Mark 11'], // 29
	['Judges 13', 'Acts 17', 'Jeremiah 26', 'Mark 12'], // 30
	['Judges 14', 'Acts 18', 'Jeremiah 27', 'Mark 13'], // 31
	// August
	['Judges 15', 'Acts 19', 'Jeremiah 28', 'Mark 14'], // 1
	['Judges 16', 'Acts 20', 'Jeremiah 29', 'Mark 15'], // 2
	['Judges 17', 'Acts 21', 'Jeremiah 30, 31', 'Mark 16'], // 3
	['Judges 18', 'Acts 22', 'Jeremiah 32', 'Psalms 1, 2'], // 4
	['Judges 19', 'Acts 23', 'Jeremiah 33', 'Psalms 3, 4'], // 5
	['Judges 20', 'Acts 24', 'Jeremiah 34', 'Psalms 5, 6'], // 6
	['Judges 21', 'Acts 25', 'Jeremiah 35', 'Psalms 7, 8'], // 7
	['Ruth 1', 'Acts 26', 'Jeremiah 36, 45', 'Psalm 9'], // 8
	['Ruth 2', 'Acts 27', 'Jeremiah 37', 'Psalm 10'], // 9
	['Ruth 3, 4', 'Acts 28', 'Jeremiah 38', 'Psalms 11, 12'], // 10
	['1 Samuel 1', 'Romans 1', 'Jeremiah 39', 'Psalms 13, 14'], // 11
	['1 Samuel 2', 'Romans 2', 'Jeremiah 40', 'Psalms 15, 16'], // 12
	['1 Samuel 3', 'Romans 3', 'Jeremiah 41', 'Psalm 17'], // 13
	['1 Samuel 4', 'Romans 4', 'Jeremiah 42', 'Psalm 18'], // 14
	['1 Samuel 5, 6', 'Romans 5', 'Jeremiah 43', 'Psalm 19'], // 15
	['1 Samuel 7, 8', 'Romans 6', 'Jeremiah 44', 'Psalms 20, 21'], // 16
	['1 Samuel 9', 'Romans 7', 'Jeremiah 46', 'Psalm 22'], // 17
	['1 Samuel 10', 'Romans 8', 'Jeremiah 47', 'Psalms 23, 24'], // 18
	['1 Samuel 11', 'Romans 9', 'Jeremiah 48', 'Psalm 25'], // 19
	['1 Samuel 12', 'Romans 10', 'Jeremiah 49', 'Psalms 26, 27'], // 20
	['1 Samuel 13', 'Romans 11', 'Jeremiah 50', 'Psalms 28, 29'], // 21
	['1 Samuel 14', 'Romans 12', 'Jeremiah 51', 'Psalm 30'], // 22
	['1 Samuel 15', 'Romans 13', 'Jeremiah 52', 'Psalm 31'], // 23
	['1 Samuel 16', 'Romans 14', 'Lamentations 1', 'Psalm 32'], // 24
	['1 Samuel 17', 'Romans 15', 'Lamentations 2', 'Psalm 33'], // 25
	['1 Samuel 18', 'Romans 16', 'Lamentations 3', 'Psalm 34'], // 26
	['1 Samuel 19', '1 Corinthians 1', 'Lamentations 4', 'Psalm 35'], // 27
	['1 Samuel 20', '1 Corinthians 2', 'Lamentations 5', 'Psalm 36'], // 28
	['1 Samuel 21, 22', '1 Corinthians 3', 'Ezekiel 1', 'Psalm 37'], // 29
	['1 Samuel 23', '1 Corinthians 4', 'Ezekiel 2', 'Psalm 38'], // 30
	['1 Samuel 24', '1 Corinthians 5', 'Ezekiel 3', 'Psalm 39'], // 31
	// September
	['1 Samuel 25', '1 Corinthians 6', 'Ezekiel 4', 'Psalms 40, 41'], // 1
	['1 Samuel 26', '1 Corinthians 7', 'Ezekiel 5', 'Psalms 42, 43'], // 2
	['1 Samuel 27', '1 Corinthians 8', 'Ezekiel 6', 'Psalm 44'], // 3
	['1 Samuel 28', '1 Corinthians 9', 'Ezekiel 7', 'Psalm 45'], // 4
	['1 Samuel 29, 30', '1 Corinthians 10', 'Ezekiel 8', 'Psalms 46, 47'], // 5
	['1 Samuel 31', '1 Corinthians 11', 'Ezekiel 9', 'Psalm 48'], // 6
	['2 Samuel 1', '1 Corinthians 12', 'Ezekiel 10', 'Psalm 49'], // 7
	['2 Samuel 2', '1 Corinthians 13', 'Ezekiel 11', 'Psalm 50'], // 8
	['2 Samuel 3', '1 Corinthians 14', 'Ezekiel 12', 'Psalm 51'], // 9
	['2 Samuel 4, 5', '1 Corinthians 15', 'Ezekiel 13', 'Psalms 52, 53, 54'], // 10
	['2 Samuel 6', '1 Corinthians 16', 'Ezekiel 14', 'Psalm 55'], // 11
	['2 Samuel 7', '2 Corinthians 1', 'Ezekiel 15', 'Psalms 56, 57'], // 12
	['2 Samuel 8, 9', '2 Corinthians 2', 'Ezekiel 16', 'Psalms 58, 59'], // 13
	['2 Samuel 10', '2 Corinthians 3', 'Ezekiel 17', 'Psalms 60, 61'], // 14
	['2 Samuel 11', '2 Corinthians 4', 'Ezekiel 18', 'Psalms 62, 63'], // 15
	['2 Samuel 12', '2 Corinthians 5', 'Ezekiel 19', 'Psalms 64, 65'], // 16
	['2 Samuel 13', '2 Corinthians 6', 'Ezekiel 20', 'Psalms 66, 67'], // 17
	['2 Samuel 14', '2 Corinthians 7', 'Ezekiel 21', 'Psalm 68'], // 18
	['2 Samuel 15', '2 Corinthians 8', 'Ezekiel 22', 'Psalm 69'], // 19
	['2 Samuel 16', '2 Corinthians 9', 'Ezekiel 23', 'Psalms 70, 71'], // 20
	['2 Samuel 17', '2 Corinthians 10', 'Ezekiel 24', 'Psalm 72'], // 21
	['2 Samuel 18', '2 Corinthians 11', 'Ezekiel 25', 'Psalm 73'], // 22
	['2 Samuel 19', '2 Corinthians 12', 'Ezekiel 26', 'Psalm 74'], // 23
	['2 Samuel 20', '2 Corinthians 13', 'Ezekiel 27', 'Psalms 75, 76'], // 24
	['2 Samuel 21', 'Galatians 1', 'Ezekiel 28', 'Psalm 77'], // 25
	['2 Samuel 22', 'Galatians 2', 'Ezekiel 29', 'Psalm 78:1–37'], // 26
	['2 Samuel 23', 'Galatians 3', 'Ezekiel 30', 'Psalm 78:38–72'], // 27
	['2 Samuel 24', 'Galatians 4', 'Ezekiel 31', 'Psalm 79'], // 28
	['1 Kings 1', 'Galatians 5', 'Ezekiel 32', 'Psalm 80'], // 29
	['1 Kings 2', 'Galatians 6', 'Ezekiel 33', 'Psalms 81, 82'], // 30
	// October
	['1 Kings 3', 'Ephesians 1', 'Ezekiel 34', 'Psalms 83, 84'], // 1
	['1 Kings 4, 5', 'Ephesians 2', 'Ezekiel 35', 'Psalm 85'], // 2
	['1 Kings 6', 'Ephesians 3', 'Ezekiel 36', 'Psalm 86'], // 3
	['1 Kings 7', 'Ephesians 4', 'Ezekiel 37', 'Psalms 87, 88'], // 4
	['1 Kings 8', 'Ephesians 5', 'Ezekiel 38', 'Psalm 89'], // 5
	['1 Kings 9', 'Ephesians 6', 'Ezekiel 39', 'Psalm 90'], // 6
	['1 Kings 10', 'Philippians 1', 'Ezekiel 40', 'Psalm 91'], // 7
	['1 Kings 11', 'Philippians 2', 'Ezekiel 41', 'Psalms 92, 93'], // 8
	['1 Kings 12', 'Philippians 3', 'Ezekiel 42', 'Psalm 94'], // 9
	['1 Kings 13', 'Philippians 4', 'Ezekiel 43', 'Psalms 95, 96'], // 10
	['1 Kings 14', 'Colossians 1', 'Ezekiel 44', 'Psalms 97, 98'], // 11
	['1 Kings 15', 'Colossians 2', 'Ezekiel 45', 'Psalms 99, 100, 101'], // 12
	['1 Kings 16', 'Colossians 3', 'Ezekiel 46', 'Psalm 102'], // 13
	['1 Kings 17', 'Colossians 4', 'Ezekiel 47', 'Psalm 103'], // 14
	['1 Kings 18', '1 Thessalonians 1', 'Ezekiel 48', 'Psalm 104'], // 15
	['1 Kings 19', '1 Thessalonians 2', 'Daniel 1', 'Psalm 105'], // 16
	['1 Kings 20', '1 Thessalonians 3', 'Daniel 2', 'Psalm 106'], // 17
	['1 Kings 21', '1 Thessalonians 4', 'Daniel 3', 'Psalm 107'], // 18
	['1 Kings 22', '1 Thessalonians 5', 'Daniel 4', 'Psalms 108, 109'], // 19
	['2 Kings 1', '2 Thessalonians 1', 'Daniel 5', 'Psalms 110, 111'], // 20
	['2 Kings 2', '2 Thessalonians 2', 'Daniel 6', 'Psalms 112, 113'], // 21
	['2 Kings 3', '2 Thessalonians 3', 'Daniel 7', 'Psalms 114, 115'], // 22
	['2 Kings 4', '1 Timothy 1', 'Daniel 8', 'Psalm 116'], // 23
	['2 Kings 5', '1 Timothy 2', 'Daniel 9', 'Psalms 117, 118'], // 24
	['2 Kings 6', '1 Timothy 3', 'Daniel 10', 'Psalm 119:1–24'], // 25
	['2 Kings 7', '1 Timothy 4', 'Daniel 11', 'Psalm 119:25–48'], // 26
	['2 Kings 8', '1 Timothy 5', 'Daniel 12', 'Psalm 119:49–72'], // 27
	['2 Kings 9', '1 Timothy 6', 'Hosea 1', 'Psalm 119:73–96'], // 28
	['2 Kings 10', '2 Timothy 1', 'Hosea 2', 'Psalm 119:97–120'], // 29
	['2 Kings 11, 12', '2 Timothy 2', 'Hosea 3, 4', 'Psalm 119:121–144'], // 30
	['2 Kings 13', '2 Timothy 3', 'Hosea 5, 6', 'Psalm 119:145–176'], // 31
	// November
	['2 Kings 14', '2 Timothy 4', 'Hosea 7', 'Psalms 120, 121, 122'], // 1
	['2 Kings 15', 'Titus 1', 'Hosea 8', 'Psalms 123, 124, 125'], // 2
	['2 Kings 16', 'Titus 2', 'Hosea 9', 'Psalms 126, 127, 128'], // 3
	['2 Kings 17', 'Titus 3', 'Hosea 10', 'Psalms 129, 130, 131'], // 4
	['2 Kings 18', 'Philemon 1', 'Hosea 11', 'Psalms 132, 133, 134'], // 5
	['2 Kings 19', 'Hebrews 1', 'Hosea 12', 'Psalms 135, 136'], // 6
	['2 Kings 20', 'Hebrews 2', 'Hosea 13', 'Psalms 137, 138'], // 7
	['2 Kings 21', 'Hebrews 3', 'Hosea 14', 'Psalm 139'], // 8
	['2 Kings 22', 'Hebrews 4', 'Joel 1', 'Psalms 140, 141'], // 9
	['2 Kings 23', 'Hebrews 5', 'Joel 2', 'Psalm 142'], // 10
	['2 Kings 24', 'Hebrews 6', 'Joel 3', 'Psalm 143'], // 11
	['2 Kings 25', 'Hebrews 7', 'Amos 1', 'Psalm 144'], // 12
	['1 Chronicles 1, 2', 'Hebrews 8', 'Amos 2', 'Psalm 145'], // 13
	['1 Chronicles 3, 4', 'Hebrews 9', 'Amos 3', 'Psalms 146, 147'], // 14
	['1 Chronicles 5, 6', 'Hebrews 10', 'Amos 4', 'Psalms 148, 149, 150'], // 15
	['1 Chronicles 7, 8', 'Hebrews 11', 'Amos 5', 'Luke 1:1–38'], // 16
	['1 Chronicles 9, 10', 'Hebrews 12', 'Amos 6', 'Luke 1:39–80'], // 17
	['1 Chronicles 11, 12', 'Hebrews 13', 'Amos 7', 'Luke 2'], // 18
	['1 Chronicles 13, 14', 'James 1', 'Amos 8', 'Luke 3'], // 19
	['1 Chronicles 15', 'James 2', 'Amos 9', 'Luke 4'], // 20
	['1 Chronicles 16', 'James 3', 'Obadiah 1', 'Luke 5'], // 21
	['1 Chronicles 17', 'James 4', 'Jonah 1', 'Luke 6'], // 22
	['1 Chronicles 18', 'James 5', 'Jonah 2', 'Luke 7'], // 23
	['1 Chronicles 19, 20', '1 Peter 1', 'Jonah 3', 'Luke 8'], // 24
	['1 Chronicles 21', '1 Peter 2', 'Jonah 4', 'Luke 9'], // 25
	['1 Chronicles 22', '1 Peter 3', 'Micah 1', 'Luke 10'], // 26
	['1 Chronicles 23', '1 Peter 4', 'Micah 2', 'Luke 11'], // 27
	['1 Chronicles 24, 25', '1 Peter 5', 'Micah 3', 'Luke 12'], // 28
	['1 Chronicles 26, 27', '2 Peter 1', 'Micah 4', 'Luke 13'], // 29
	['1 Chronicles 28', '2 Peter 2', 'Micah 5', 'Luke 14'], // 30
	// December
	['1 Chronicles 29', '2 Peter 3', 'Micah 6', 'Luke 15'], // 1
	['2 Chronicles 1', '1 John 1', 'Micah 7', 'Luke 16'], // 2
	['2 Chronicles 2', '1 John 2', 'Nahum 1', 'Luke 17'], // 3
	['2 Chronicles 3, 4', '1 John 3', 'Nahum 2', 'Luke 18'], // 4
	['2 Chronicles 5, 6:1–11', '1 John 4', 'Nahum 3', 'Luke 19'], // 5
	['2 Chronicles 6:12–42', '1 John 5', 'Habakkuk 1', 'Luke 20'], // 6
	['2 Chronicles 7', '2 John 1', 'Habakkuk 2', 'Luke 21'], // 7
	['2 Chronicles 8', '3 John 1', 'Habakkuk 3', 'Luke 22'], // 8
	['2 Chronicles 9', 'Jude 1', 'Zephaniah 1', 'Luke 23'], // 9
	['2 Chronicles 10', 'Revelation 1', 'Zephaniah 2', 'Luke 24'], // 10
	['2 Chronicles 11, 12', 'Revelation 2', 'Zephaniah 3', 'John 1'], // 11
	['2 Chronicles 13', 'Revelation 3', 'Haggai 1', 'John 2'], // 12
	['2 Chronicles 14, 15', 'Revelation 4', 'Haggai 2', 'John 3'], // 13
	['2 Chronicles 16', 'Revelation 5', 'Zechariah 1', 'John 4'], // 14
	['2 Chronicles 17', 'Revelation 6', 'Zechariah 2', 'John 5'], // 15
	['2 Chronicles 18', 'Revelation 7', 'Zechariah 3', 'John 6'], // 16
	['2 Chronicles 19, 20', 'Revelation 8', 'Zechariah 4', 'John 7'], // 17
	['2 Chronicles 21', 'Revelation 9', 'Zechariah 5', 'John 8'], // 18
	['2 Chronicles 22, 23', 'Revelation 10', 'Zechariah 6', 'John 9'], // 19
	['2 Chronicles 24', 'Revelation 11', 'Zechariah 7', 'John 10'], // 20
	['2 Chronicles 25', 'Revelation 12', 'Zechariah 8', 'John 11'], // 21
	['2 Chronicles 26', 'Revelation 13', 'Zechariah 9', 'John 12'], // 22
	['2 Chronicles 27, 28', 'Revelation 14', 'Zechariah 10', 'John 13'], // 23
	['2 Chronicles 29', 'Revelation 15', 'Zechariah 11', 'John 14'], // 24
	['2 Chronicles 30', 'Revelation 16', 'Zechariah 12, 13:1', 'John 15'], // 25
	['2 Chronicles 31', 'Revelation 17', 'Zechariah 13:2–9', 'John 16'], // 26
	['2 Chronicles 32', 'Revelation 18', 'Zechariah 14', 'John 17'], // 27
	['2 Chronicles 33', 'Revelation 19', 'Malachi 1', 'John 18'], // 28
	['2 Chronicles 34', 'Revelation 20', 'Malachi 2', 'John 19'], // 29
	['2 Chronicles 35', 'Revelation 21', 'Malachi 3', 'John 20'], // 30
	['2 Chronicles 36', 'Revelation 22', 'Malachi 4', 'John 21'], // 31
];

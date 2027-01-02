# Changelog

What changed in Haqdaar, newest first. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/). Each line names the pull request and the GitHub username of its author.

## [Unreleased]

### Added

- Scheme details in Telugu and Hindi ([#17], waazy-w), and in Urdu, Bengali, Marathi and Tamil ([#22], waazy-w). They are computer translations that no fluent speaker has reviewed yet.
- Numbers can be typed in local digits, such as ৬৭ ([#131], nourddinak).
- The number boxes accept ₹2000, 2000/- and 60% ([#238], Tushar7777op).
- The farmland question says how to change hectares into acres ([#128], nourddinak).
- Helpline numbers can be tapped to call them ([#135], staywithduong).
- A "Start again" link on the results page ([#170], sarthakshetty94).
- The printed results show the address of the site ([#169], 9jaDevo).
- A link on every page for reporting a mistake ([#130], nourddinak).
- Each source link shows the name of the website it leads to ([#148], sarthakshetty94).
- The scheme names on the home page are also in Hindi ([#80], nourddinak).
- A picture, a title and a line of text when someone shares a link ([#137], ashokwebs).
- The questions and results pages have their own titles ([#102], nourddinak).
- The pages tell the browser to block requests to other websites ([#219], akaletekoffilevis).
- Search engines are told about the question pages in all 13 languages ([#126], YousufJumani).
- The scheme rules can be used in other projects as a package, `haqdaar-rules`. It is not on npm yet ([#20], waazy-w).
- Support for state schemes, shown only to people in that state. None is included yet ([#32], sattiku).

### Changed

- Everything runs in the browser, so answers never leave the device. The site is plain files with no server ([#25], sattiku), at [sattiku.github.io/haqdaar](https://sattiku.github.io/haqdaar/) ([#26], sattiku).
- The questions can be used sooner on a slow phone ([#19], waazy-w), and the home page is a much smaller download ([#134], nourddinak).
- The title of the home page says what the site does ([#207], wrvnnull).
- A number that a question does not accept gets a message that says which numbers it does accept ([#127], nourddinak).
- When the app cannot tell if a rule is met, the PM-SYM and PM-KISAN cards say what to check ([#132], nourddinak).
- The README says that Haqdaar is not affiliated with Haqdarshak ([#21], waazy-w).
- Printed results give only the names of the schemes that do not apply, which saves paper ([#237], 9jaDevo).

### Removed

- The question about how many people live in the home, because no scheme uses the answer ([#136], nourddinak).

### Fixed

#### What people are told about a scheme

- A disability below 40% counts as close to the disability pension, not as meeting its rules ([#111], nourddinak).
- The widow pension card says that it is only for women ([#166], sattiku).
- The PM-KISAN card names every group that the scheme excludes ([#112], nourddinak).
- The health card for people aged 70 and over lists the right papers, and says that the family shares the amount ([#113], nourddinak).
- The old-age pension card gives the scheme's new name ([#109], nourddinak).
- The home page shows both ration amounts ([#79], nourddinak).
- The ration card no longer quotes Maharashtra for a rule that covers all of India ([#220], ariomen9670-create).
- The papers for the widow pension include the BPL card, which some states ask for ([#221], ariomen9670-create).

#### Questions and results

- The answers are kept when the connection drops on the last question ([#129], nourddinak).
- A message appears when the questions page has not loaded fully ([#125], nourddinak).
- The browser's Back and Forward buttons follow the questions ([#69], Pybsama).
- The number typed in the farmland box stays visible on phones, a double tap no longer answers the next question, and long words stay inside their card ([#47] and [#49], sattiku).
- Each question stays visible and focused on Next and Back ([#50], Orange-Kirk).
- Scrolling with a mouse wheel no longer changes a typed number ([#51], Pyara-Singh).
- Text that is not a number gets a message ([#88], staywithduong).
- The examples in the Bengali, Odia and Assamese questions use the digits 0 to 9, as the other languages do ([#211], akaletekoffilevis).
- The message for failed results appears only once ([#54], YousufJumani).
- The results open at the top of the page ([#110], nourddinak).
- The first question is visible when the phone is held sideways ([#124], nourddinak).
- The button for the results comes into view after choosing a state ([#224], slx202).
- The three steps on the home page can be read when scripts fail to load ([#104], nourddinak).
- Search engines no longer list the results pages, which are empty without answers ([#168], samdroz).
- With JavaScript turned off, the questions and results pages show a notice that says to turn it on ([#242], chiragdhunna).
- The message about a page that has not loaded fully also appears, after about a minute, when a script never answers ([#245], ariomen9670-create).
- Back on the results page opens the last question with the answers still there. They are kept in memory only ([#249], DonFazen).

#### Accessibility

- The keyboard focus ring is fully visible in the state list ([#52], Pybsama), below the header ([#98], Pybsama), on buttons and language tiles ([#146], Pybsama) and in high contrast mode ([#68], Lakshayx07).
- Focus moves to the heading when the results open ([#82], ashokwebs).
- Screen readers connect the message about a number to its box ([#147], Pybsama), hear which theme the button switches to ([#53], Pybsama), and know which text is still in English ([#101], nourddinak).
- The hint on questions with answer buttons is connected to the answers for screen readers ([#214], ariomen9670-create).
- The "Skip to content" link is in the language of the page ([#108], nourddinak).
- The outlines of answer buttons and number boxes are easier to see ([#103], nourddinak).
- The outlines of the "Print this list" and "Start again" buttons are easier to see ([#236], Preet1307).
- The main buttons and the progress bar can be seen in high contrast mode ([#216], jahnvi-sharma1526).
- The header fits on a phone when the text size is large ([#116], nourddinak).
- The list of states is one Tab stop, and the arrow keys, Home, End and letters move through it ([#246], ariomen9670-create).

#### Urdu, printing and appearance

- In Urdu, the progress counter reads left to right ([#18], maxlongartist), the footer reads right to left ([#96], umarcodes), and printed web addresses read left to right ([#81], nourddinak).
- The top of Urdu pages is laid out from right to left ([#222], ariomen9670-create).
- Results print black on white in dark mode ([#48], aaryankasaudhan91-dev), and most cards fit on one sheet ([#55], Pybsama).
- The date a source was checked can be read when the browser has no month names in that language ([#70], Pybsama).
- Icons have the right size ([#24], 25mohit), the browser bar has the colour of the page ([#23], prajyotdev530), and the names in the language tiles are centred ([#115], nourddinak).
- The thin green line at the top of the page is gone ([#192], akaletekoffilevis).
- The scroll bars are dark in dark mode ([#209], akaletekoffilevis).
- On phones, the colour of the browser bar follows the dark mode button, also after a reload and on the next page ([#171], ayushxwork).

### For contributors

- New tests for the limits in the rules ([#99], nourddinak), for amounts and dates ([#100], nourddinak), for wrong results ([#114], nourddinak), for helpline links ([#133], nourddinak) and for the written numbers of schemes and languages ([#167], arry043).
- The tests of the rules package run on Windows ([#97], staywithduong), and the tests pass when the site's folder is set ([#150], sattiku).
- Gaps in the contributor instructions are filled ([#107], nourddinak), and three outdated notes are corrected ([#172], sapeya-dev).
- The README of the rules package explains `cannotTell`, the text to show when the answers are not enough to judge a rule ([#210], sapeya-dev).
- TypeScript knows the functions of Node 24, the version the project uses ([#217], akaletekoffilevis).
- Three messages that the app never showed are removed from the language files ([#106], nourddinak).
- The tests fail when a link between the project's documents is broken ([#227], DonFazen).
- A research note says how older people apply for free aids under Rashtriya Vayoshri Yojana (RVY), and which income rules conflict. The scheme is not added to the app ([#228], SHOOP111).
- The tests refuse source links that only look official ([#234], shubham17290).
- A test checks that the example in the README really runs ([#235], DonFazen).
- New tests catch nine mistakes that no test caught before ([#241], DonFazen).
- A research note says how Maharashtra pays the Shravanbal pension, and where its income rules disagree. The scheme is not added to the app ([#248], SHOOP111).

## [0.1.0] - 2026-12-26

The first release.

### Added

- Nine or ten simple questions, one per screen, with no login. Answers are not stored.
- Results that show which schemes a person appears to qualify for, which they are close to, and which don't apply now.
- For each scheme: what you get, the papers to carry, where to go, why people are turned away, and the official pages behind the rules with the date each was checked.
- Eleven central government schemes: IGNOAPS, IGNWPS, IGNDPS, NFSA, PM-JAY (age 70 and over), PM-KISAN, APY, PM-SYM, PM-KMY, PMJJBY and PMSBY.
- Thirteen languages, including right-to-left Urdu. Twelve are computer translations that no fluent speaker has reviewed. Scheme details were in English only.
- Selected answers are clear to screen reader users ([#14], YousufJumani, the first outside contributor).

The [release notes](https://github.com/sattiku/haqdaar/releases/tag/v0.1.0) also list the known limits.

[Unreleased]: https://github.com/sattiku/haqdaar/compare/v0.1.0...main
[0.1.0]: https://github.com/sattiku/haqdaar/releases/tag/v0.1.0
[#14]: https://github.com/sattiku/haqdaar/pull/14
[#17]: https://github.com/sattiku/haqdaar/pull/17
[#18]: https://github.com/sattiku/haqdaar/pull/18
[#19]: https://github.com/sattiku/haqdaar/pull/19
[#20]: https://github.com/sattiku/haqdaar/pull/20
[#21]: https://github.com/sattiku/haqdaar/pull/21
[#22]: https://github.com/sattiku/haqdaar/pull/22
[#23]: https://github.com/sattiku/haqdaar/pull/23
[#24]: https://github.com/sattiku/haqdaar/pull/24
[#25]: https://github.com/sattiku/haqdaar/pull/25
[#26]: https://github.com/sattiku/haqdaar/pull/26
[#32]: https://github.com/sattiku/haqdaar/pull/32
[#47]: https://github.com/sattiku/haqdaar/pull/47
[#48]: https://github.com/sattiku/haqdaar/pull/48
[#49]: https://github.com/sattiku/haqdaar/pull/49
[#50]: https://github.com/sattiku/haqdaar/pull/50
[#51]: https://github.com/sattiku/haqdaar/pull/51
[#52]: https://github.com/sattiku/haqdaar/pull/52
[#53]: https://github.com/sattiku/haqdaar/pull/53
[#54]: https://github.com/sattiku/haqdaar/pull/54
[#55]: https://github.com/sattiku/haqdaar/pull/55
[#68]: https://github.com/sattiku/haqdaar/pull/68
[#69]: https://github.com/sattiku/haqdaar/pull/69
[#70]: https://github.com/sattiku/haqdaar/pull/70
[#79]: https://github.com/sattiku/haqdaar/pull/79
[#80]: https://github.com/sattiku/haqdaar/pull/80
[#81]: https://github.com/sattiku/haqdaar/pull/81
[#82]: https://github.com/sattiku/haqdaar/pull/82
[#88]: https://github.com/sattiku/haqdaar/pull/88
[#96]: https://github.com/sattiku/haqdaar/pull/96
[#97]: https://github.com/sattiku/haqdaar/pull/97
[#98]: https://github.com/sattiku/haqdaar/pull/98
[#99]: https://github.com/sattiku/haqdaar/pull/99
[#100]: https://github.com/sattiku/haqdaar/pull/100
[#101]: https://github.com/sattiku/haqdaar/pull/101
[#102]: https://github.com/sattiku/haqdaar/pull/102
[#103]: https://github.com/sattiku/haqdaar/pull/103
[#104]: https://github.com/sattiku/haqdaar/pull/104
[#106]: https://github.com/sattiku/haqdaar/pull/106
[#107]: https://github.com/sattiku/haqdaar/pull/107
[#108]: https://github.com/sattiku/haqdaar/pull/108
[#109]: https://github.com/sattiku/haqdaar/pull/109
[#110]: https://github.com/sattiku/haqdaar/pull/110
[#111]: https://github.com/sattiku/haqdaar/pull/111
[#112]: https://github.com/sattiku/haqdaar/pull/112
[#113]: https://github.com/sattiku/haqdaar/pull/113
[#114]: https://github.com/sattiku/haqdaar/pull/114
[#115]: https://github.com/sattiku/haqdaar/pull/115
[#116]: https://github.com/sattiku/haqdaar/pull/116
[#124]: https://github.com/sattiku/haqdaar/pull/124
[#125]: https://github.com/sattiku/haqdaar/pull/125
[#126]: https://github.com/sattiku/haqdaar/pull/126
[#127]: https://github.com/sattiku/haqdaar/pull/127
[#128]: https://github.com/sattiku/haqdaar/pull/128
[#129]: https://github.com/sattiku/haqdaar/pull/129
[#130]: https://github.com/sattiku/haqdaar/pull/130
[#131]: https://github.com/sattiku/haqdaar/pull/131
[#132]: https://github.com/sattiku/haqdaar/pull/132
[#133]: https://github.com/sattiku/haqdaar/pull/133
[#134]: https://github.com/sattiku/haqdaar/pull/134
[#135]: https://github.com/sattiku/haqdaar/pull/135
[#136]: https://github.com/sattiku/haqdaar/pull/136
[#137]: https://github.com/sattiku/haqdaar/pull/137
[#146]: https://github.com/sattiku/haqdaar/pull/146
[#147]: https://github.com/sattiku/haqdaar/pull/147
[#148]: https://github.com/sattiku/haqdaar/pull/148
[#150]: https://github.com/sattiku/haqdaar/pull/150
[#166]: https://github.com/sattiku/haqdaar/pull/166
[#167]: https://github.com/sattiku/haqdaar/pull/167
[#168]: https://github.com/sattiku/haqdaar/pull/168
[#169]: https://github.com/sattiku/haqdaar/pull/169
[#170]: https://github.com/sattiku/haqdaar/pull/170
[#171]: https://github.com/sattiku/haqdaar/pull/171
[#172]: https://github.com/sattiku/haqdaar/pull/172
[#192]: https://github.com/sattiku/haqdaar/pull/192
[#207]: https://github.com/sattiku/haqdaar/pull/207
[#209]: https://github.com/sattiku/haqdaar/pull/209
[#210]: https://github.com/sattiku/haqdaar/pull/210
[#211]: https://github.com/sattiku/haqdaar/pull/211
[#214]: https://github.com/sattiku/haqdaar/pull/214
[#216]: https://github.com/sattiku/haqdaar/pull/216
[#217]: https://github.com/sattiku/haqdaar/pull/217
[#219]: https://github.com/sattiku/haqdaar/pull/219
[#220]: https://github.com/sattiku/haqdaar/pull/220
[#221]: https://github.com/sattiku/haqdaar/pull/221
[#222]: https://github.com/sattiku/haqdaar/pull/222
[#224]: https://github.com/sattiku/haqdaar/pull/224
[#227]: https://github.com/sattiku/haqdaar/pull/227
[#228]: https://github.com/sattiku/haqdaar/pull/228
[#234]: https://github.com/sattiku/haqdaar/pull/234
[#235]: https://github.com/sattiku/haqdaar/pull/235
[#236]: https://github.com/sattiku/haqdaar/pull/236
[#237]: https://github.com/sattiku/haqdaar/pull/237
[#238]: https://github.com/sattiku/haqdaar/pull/238
[#241]: https://github.com/sattiku/haqdaar/pull/241
[#242]: https://github.com/sattiku/haqdaar/pull/242
[#245]: https://github.com/sattiku/haqdaar/pull/245
[#246]: https://github.com/sattiku/haqdaar/pull/246
[#248]: https://github.com/sattiku/haqdaar/pull/248
[#249]: https://github.com/sattiku/haqdaar/pull/249

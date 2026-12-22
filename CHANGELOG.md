# Changelog

## [2.3.21](https://github.com/markbang/cohub-mobile/compare/v2.3.20...v2.3.21) (2026-12-22)


### Features

* support Cohub chat questions, machine mentions and generation estimates ([265834f](https://github.com/markbang/cohub-mobile/commit/265834fc4a7ab24f026ab2502f8febc0e612e64c))

## [2.3.20](https://github.com/markbang/cohub-mobile/compare/v2.3.19...v2.3.20) (2026-12-20)


### Features

* adopt @neta-art/cohub 13.37.0 and recent Cohub updates ([0c82a79](https://github.com/markbang/cohub-mobile/commit/0c82a79ac16cfd43ccdbf4bbc34f200ceafd9a6a))
* **chat:** add pins, media generation, connection mentions and continuous dictation ([8255857](https://github.com/markbang/cohub-mobile/commit/825585764364c2c79ff8242feb0b203d27e5fd9a))
* **files:** support images, frontmatter, and relative links in Markdown preview ([c148a04](https://github.com/markbang/cohub-mobile/commit/c148a0438e256e553cd64aaac71804a85170a670))
* preview Local Space images and adopt Cohub SDK 13.45 ([275eb9f](https://github.com/markbang/cohub-mobile/commit/275eb9fe61637567e96cb8ef8ae715b363209b40))
* **settings:** add text size preview sheet ([f3ff32a](https://github.com/markbang/cohub-mobile/commit/f3ff32ad7ee479c994b421577ff8d437302b7f73))
* support multi-account management across prod and dev ([35c40ea](https://github.com/markbang/cohub-mobile/commit/35c40ea99a121fd8aef71160dd45e27186c62771))


### Fixes

* **files:** render Markdown document images via React Native Image ([a88c25e](https://github.com/markbang/cohub-mobile/commit/a88c25e81051a7961679578cfad1bef46afc9a38))
* **files:** render SVG badges and honor HTML image size and alignment in Markdown preview ([1ad433a](https://github.com/markbang/cohub-mobile/commit/1ad433a4413c6767043a26d816228019f91b98b0))
* isolate add-account sign-in storage from active session ([16be86b](https://github.com/markbang/cohub-mobile/commit/16be86b502623b6c2930874be98fb630f87cdb1b))
* **navigation:** target the nested Chats and Spaces tab routes ([fecd656](https://github.com/markbang/cohub-mobile/commit/fecd6560229fb554069a7a281500f24589d39b02))
* place switch account button directly above sign out ([d8cf89c](https://github.com/markbang/cohub-mobile/commit/d8cf89ce7c33877db04ab01a36901d44fa11e6d6))
* **settings:** animate text size reflow preview ([0fd487e](https://github.com/markbang/cohub-mobile/commit/0fd487ed1045c1aa91d6015cb4221634d16a0c4f))
* **settings:** subscribe text reflow to animation frames and wrap onto the next line ([6f83391](https://github.com/markbang/cohub-mobile/commit/6f8339136855b721298f7cea84ed4041c676878a))
* **ui:** keep selected filter chip labels on one line ([3e072b1](https://github.com/markbang/cohub-mobile/commit/3e072b1634418083925c7d576525106229f1f328))
* **web:** declare worklet-captured sheet panels before sheetMorphFrame ([#305](https://github.com/markbang/cohub-mobile/issues/305)) ([f4df2f1](https://github.com/markbang/cohub-mobile/commit/f4df2f1eccb07eec8783caee547e02580960bd6e))

## [2.3.19](https://github.com/markbang/cohub-mobile/compare/v2.3.18...v2.3.19) (2026-12-02)


### Features

* adopt @neta-art/cohub 13.34.1 ([d06251b](https://github.com/markbang/cohub-mobile/commit/d06251b9b3ff81cd1d2d9dc38cdedab2ca7ae759))
* **chat:** turn disclosure chevrons and fade their contents in the native timeline ([46f533d](https://github.com/markbang/cohub-mobile/commit/46f533deece11585952c17d1f8e6749cac6090e8))
* **inbox:** add the notification inbox ([cc43fbf](https://github.com/markbang/cohub-mobile/commit/cc43fbf9c6035e4943e49fc3b4da0965ae35a1e5))
* **ui-snapshots:** record the striped Chat under the glass chrome ([#301](https://github.com/markbang/cohub-mobile/issues/301)) ([021ebb3](https://github.com/markbang/cohub-mobile/commit/021ebb37edce9cb2204027645a3b62c89c9e8879))
* **ui-snapshots:** shoot a dense fixture under the tab bar's glass ([#302](https://github.com/markbang/cohub-mobile/issues/302)) ([640b705](https://github.com/markbang/cohub-mobile/commit/640b705bcd7a958815786134ea38c21d64de5f1a))
* **ui-snapshots:** validate generated flows and add a typed composer screen ([#304](https://github.com/markbang/cohub-mobile/issues/304)) ([35aab4e](https://github.com/markbang/cohub-mobile/commit/35aab4e26ff9ec93e08ed75d334825528e2d5699))
* **ui:** carry lists, filter chips, folders, and the update banner into their next state ([fb06316](https://github.com/markbang/cohub-mobile/commit/fb06316bbaab9bc16b6bf5ceaea89d5055ebc095))


### Fixes

* **chat:** default to the first catalog model and drop the automatic option ([7832ea2](https://github.com/markbang/cohub-mobile/commit/7832ea2e43cb1cdf311d6bdd093997627c26cd35))
* **chat:** restore a settled local Turn's requested model in the composer ([93d8b23](https://github.com/markbang/cohub-mobile/commit/93d8b238643fbf49833e70d53aee5056f7de3b54))
* **composer:** grow with soft-wrapped typing on iOS ([#303](https://github.com/markbang/cohub-mobile/issues/303)) ([6ac1f4f](https://github.com/markbang/cohub-mobile/commit/6ac1f4f460ec40a049b7ffa151905285451452d6))
* **composer:** keep the keyboard while it wraps and animate the expansion ([254e4c2](https://github.com/markbang/cohub-mobile/commit/254e4c27deb2520714ec3265bf8c8bd0e3d70fff))
* **composer:** measure JS-set drafts with their text layout ([#292](https://github.com/markbang/cohub-mobile/issues/292)) ([03ddc7f](https://github.com/markbang/cohub-mobile/commit/03ddc7fdf090d0c48d3ca73a2497787c82fc62f8))
* **deps:** patch the cross-spawn and ws advisories in build tooling ([774534d](https://github.com/markbang/cohub-mobile/commit/774534d9eb46113ee622f2fa7975061b54c4293b))
* **ui-snapshots:** make the offline default capture green ([#295](https://github.com/markbang/cohub-mobile/issues/295)) ([aff81ef](https://github.com/markbang/cohub-mobile/commit/aff81efa8b2d39320c3647659bbc3f1a01f10009))
* **ui:** keep the collapsed Large Title clear of the bar's buttons ([f639d3d](https://github.com/markbang/cohub-mobile/commit/f639d3d61f16ae08fbcbfbbff1abb768406537af))


### CI

* **ui-snapshots:** capture a core set by default and the full list on demand ([#297](https://github.com/markbang/cohub-mobile/issues/297)) ([bccfd34](https://github.com/markbang/cohub-mobile/commit/bccfd34349eadc3e08b5f1df77286c64f1f5a7b5))
* **ui-snapshots:** capture the iOS phone and tablet targets in parallel ([#291](https://github.com/markbang/cohub-mobile/issues/291)) ([5c535b8](https://github.com/markbang/cohub-mobile/commit/5c535b849991dbde4cb2512b12d72d386245031d))
* **ui-snapshots:** restore dependencies in capture jobs, warm the driver ([#300](https://github.com/markbang/cohub-mobile/issues/300)) ([242c422](https://github.com/markbang/cohub-mobile/commit/242c422ab4ef4b356ec4258333e3c77f02f04d5a))
* **ui-snapshots:** shard the iOS capture into five jobs and retry only the driver start ([#296](https://github.com/markbang/cohub-mobile/issues/296)) ([eb7b858](https://github.com/markbang/cohub-mobile/commit/eb7b8585536e75f5393b31f659160d65dfc3a85c))
* **ui-snapshots:** wait for the iOS open-link question and warm Metro during boot ([#294](https://github.com/markbang/cohub-mobile/issues/294)) ([b1fb606](https://github.com/markbang/cohub-mobile/commit/b1fb60643db9df577fc2193dabd2b043eab17543))

## [2.3.18](https://github.com/markbang/cohub-mobile/compare/v2.3.17...v2.3.18) (2026-11-24)


### Features

* **chat:** name tool calls, summarize Turns, and count live time ([8ed8186](https://github.com/markbang/cohub-mobile/commit/8ed81866ecea484f10ef8f80dde572e8b2a80e44))
* **chat:** shimmer the live reply's status label ([7c12d98](https://github.com/markbang/cohub-mobile/commit/7c12d9890541b6b115e6f00a213a02afb82e8f0a))
* **ui-snapshots:** render the account screens from seeded fixtures ([#290](https://github.com/markbang/cohub-mobile/issues/290)) ([b141f24](https://github.com/markbang/cohub-mobile/commit/b141f244a8550cf02e4a2203bd8a61f44ce2e7aa))
* **update:** animate the Android update banner in and out ([25e328e](https://github.com/markbang/cohub-mobile/commit/25e328ed63a6caca58e0714da70f01a788838f46))


### Fixes

* **chat:** clip the wrapped composer's text at whole lines ([#289](https://github.com/markbang/cohub-mobile/issues/289)) ([54f1b6d](https://github.com/markbang/cohub-mobile/commit/54f1b6d1850bf1a57b5218f746574a31902798d7))
* **chat:** give the composer's text the full width once it wraps ([#287](https://github.com/markbang/cohub-mobile/issues/287)) ([5ce6548](https://github.com/markbang/cohub-mobile/commit/5ce654872ae6a1954f96a67e97f4a497efee29e1))
* **refresh:** continue an Android pull from where the spring back is ([f9b4800](https://github.com/markbang/cohub-mobile/commit/f9b48006a1430d083381fe712df74319a9c06660))

## [2.3.17](https://github.com/markbang/cohub-mobile/compare/v2.3.16...v2.3.17) (2026-11-23)


### Fixes

* **chat:** match iOS 26 on header, composer, receipts and failure states ([#278](https://github.com/markbang/cohub-mobile/issues/278)) ([04b66ef](https://github.com/markbang/cohub-mobile/commit/04b66ef5ef4afe3a64359edef539041b47c6dece))
* **chat:** restore the iOS timeline keyboard until the next native build ([#280](https://github.com/markbang/cohub-mobile/issues/280)) ([3dc116d](https://github.com/markbang/cohub-mobile/commit/3dc116dcd1efb62cfae64d7b726cdc35708bc6b3))
* **chat:** show delivery once and mark where unread messages start ([#277](https://github.com/markbang/cohub-mobile/issues/277)) ([1d44531](https://github.com/markbang/cohub-mobile/commit/1d44531fc9be68f99ddbb8d4ad1f05f1711d755c))
* **e2e:** sign snapshot runs in without a sign-in code email ([#281](https://github.com/markbang/cohub-mobile/issues/281)) ([df12724](https://github.com/markbang/cohub-mobile/commit/df12724cf5f2bc4608f097d2e7cbdd9ae3973a06))

## [2.3.16](https://github.com/markbang/cohub-mobile/compare/v2.3.15...v2.3.16) (2026-11-21)


### Fixes

* **android:** give the drawn alert iOS's measured card shadow ([#275](https://github.com/markbang/cohub-mobile/issues/275)) ([9a91757](https://github.com/markbang/cohub-mobile/commit/9a91757d91f7ab6db1364ff1e138f1540bb61433))


### CI

* build iOS with the Xcode 27 SDK ([d6347e2](https://github.com/markbang/cohub-mobile/commit/d6347e20a44d96c0e14df0417bf91178cbe9717e))

## [2.3.15](https://github.com/markbang/cohub-mobile/compare/v2.3.14...v2.3.15) (2026-11-21)


### Features

* align with Cohub 13.26 sessions, speech, and Library ([#268](https://github.com/markbang/cohub-mobile/issues/268)) ([009fc51](https://github.com/markbang/cohub-mobile/commit/009fc5184dec74240b385093cd03ea3029ffa2ab))
* **space:** view and control a local Space's computer screens ([65c3441](https://github.com/markbang/cohub-mobile/commit/65c3441010d63443a4b4f04a574deefda7c6e2a8))
* **web:** side rail and inline title for the desktop list pane ([#262](https://github.com/markbang/cohub-mobile/issues/262)) ([a575f04](https://github.com/markbang/cohub-mobile/commit/a575f046575ca0d6b613debbaacd5261c7d874d8))


### Fixes

* **chat:** place compaction at its Turn and let row scroll boxes scroll on Android ([e28bcb4](https://github.com/markbang/cohub-mobile/commit/e28bcb4a477e74fe29d021a68b0ecf0ad255d724))
* **chats:** keep only on-screen rows fading out so a trimmed list cannot exhaust React's update limit ([#266](https://github.com/markbang/cohub-mobile/issues/266)) ([ceaf403](https://github.com/markbang/cohub-mobile/commit/ceaf40344993cb839fd58bbc2ee8492f3586c4b1))
* **composer:** draw the harness and model pickers as glass controls without chevrons ([4b3ecf0](https://github.com/markbang/cohub-mobile/commit/4b3ecf0e36c5546dc6acf54493e9d7f067450b51))
* **data:** apply pins and other toggles locally and send only the latest intent ([#264](https://github.com/markbang/cohub-mobile/issues/264)) ([ee716a4](https://github.com/markbang/cohub-mobile/commit/ee716a43dac109c69406cc982bd26895c726dbaa))
* **diagnostics:** keep full error stacks and the React component stack ([#265](https://github.com/markbang/cohub-mobile/issues/265)) ([7b635db](https://github.com/markbang/cohub-mobile/commit/7b635dbf104310bd04e765ad27469a5c74865d6c))
* **nav:** seed the tab app on Chats and hold a Bot chat until its page is known ([#263](https://github.com/markbang/cohub-mobile/issues/263)) ([0cd103d](https://github.com/markbang/cohub-mobile/commit/0cd103d6f57ebcc525c2578d948a30730201d486))
* **web:** give the chat pane a solid header, a reading column, and working composer controls ([#261](https://github.com/markbang/cohub-mobile/issues/261)) ([040ade2](https://github.com/markbang/cohub-mobile/commit/040ade2147cc05a99d1139ffd861c4a20ea8d014))
* **web:** open message images in the viewer and give them the browser's image menu ([#258](https://github.com/markbang/cohub-mobile/issues/258)) ([bcc5526](https://github.com/markbang/cohub-mobile/commit/bcc5526d260a973d48946607947a876fe520c78e))


### Documentation

* split app architecture analysis into English and Chinese files ([#260](https://github.com/markbang/cohub-mobile/issues/260)) ([757df95](https://github.com/markbang/cohub-mobile/commit/757df9578970e28fc094b7adb0a6025af4fa3d6c))


### Build

* migrate tooling to Bun and oxlint ([#269](https://github.com/markbang/cohub-mobile/issues/269)) ([dd6d4e7](https://github.com/markbang/cohub-mobile/commit/dd6d4e7d32a4120826c85b93ef26764de802b973))

## [2.3.14](https://github.com/markbang/cohub-mobile/compare/v2.3.13...v2.3.14) (2026-11-12)


### Features

* **about:** show the running OTA update next to the app version ([#247](https://github.com/markbang/cohub-mobile/issues/247)) ([586fe69](https://github.com/markbang/cohub-mobile/commit/586fe69ef172dc949498f3f8e5872978fc0703ec))
* **bots:** add Bot mode where each Bot is one continuous Chat ([#226](https://github.com/markbang/cohub-mobile/issues/226)) ([2dc4946](https://github.com/markbang/cohub-mobile/commit/2dc49463744b267e280679bd4e32d1fb558a54f7))
* **bots:** draw Bot pages and the Bots view as a messaging app ([#229](https://github.com/markbang/cohub-mobile/issues/229)) ([078a92a](https://github.com/markbang/cohub-mobile/commit/078a92ac0d497cea47e17a2d6b1637a98085195b))
* **bots:** make each Bot's context window a saved setting, 200k by default ([#239](https://github.com/markbang/cohub-mobile/issues/239)) ([df15b1a](https://github.com/markbang/cohub-mobile/commit/df15b1a03cc3b4cff7017aefc377d2de0af690bc))
* **bots:** offer six context window tiers, capped at the model's window ([#240](https://github.com/markbang/cohub-mobile/issues/240)) ([34787f2](https://github.com/markbang/cohub-mobile/commit/34787f25863426979370a6abe536442a45f6e807))
* **bots:** pin Bots as a row of faces above the Bots list ([#241](https://github.com/markbang/cohub-mobile/issues/241)) ([a818f36](https://github.com/markbang/cohub-mobile/commit/a818f36f5c30e3d69137169983334c0457f4bcaf))
* **bots:** show Bot Chats as message bubbles and drop the needs-you label ([845cdf3](https://github.com/markbang/cohub-mobile/commit/845cdf3906ddae5693b30a14e8e8f5e4b02b104c))
* **bots:** show messages between Bots as their own compact rows ([#245](https://github.com/markbang/cohub-mobile/issues/245)) ([d0ad286](https://github.com/markbang/cohub-mobile/commit/d0ad286fc2ba34d96e4c4cf2e55c130f2302b405))
* **bots:** show other Bots' messages under their name on a Bot's page ([#233](https://github.com/markbang/cohub-mobile/issues/233)) ([b699e33](https://github.com/markbang/cohub-mobile/commit/b699e333cc3fca2d97a65e5eea36531b7210f5b5))
* **bots:** split each Bot into a working Chat and a Chat the user reads ([#227](https://github.com/markbang/cohub-mobile/issues/227)) ([b5f8f34](https://github.com/markbang/cohub-mobile/commit/b5f8f340e236526021f092288c9f0c72a998b525))
* **chats:** mark every Chat as read from the filter menu ([7b73bcc](https://github.com/markbang/cohub-mobile/commit/7b73bcc08c69dd12eb3c1fac35513bbb975fcba5))
* **ui:** carry images, list rows, and Android search into their next state ([#234](https://github.com/markbang/cohub-mobile/issues/234)) ([69e821d](https://github.com/markbang/cohub-mobile/commit/69e821d9e9fa162fdef36c6deb253c6d9d4c00aa))
* **web:** publish Bot mode as a Cohub App ([#251](https://github.com/markbang/cohub-mobile/issues/251)) ([d11a542](https://github.com/markbang/cohub-mobile/commit/d11a542b79857cec8d7dc88fc5c17bb345fbd782))


### Fixes

* **android:** draw iOS's soft scroll edge under every blurred header ([6a258f4](https://github.com/markbang/cohub-mobile/commit/6a258f4e238f5c62cef09d8383b34610bfd16a14))
* **android:** refract the whole screen under the chat header menus ([4f0eb58](https://github.com/markbang/cohub-mobile/commit/4f0eb5835bea0f3cdc7f02e6c2e7d19822fc3a3e))
* **android:** taper the soft edge's blur into its tail ([7199cc9](https://github.com/markbang/cohub-mobile/commit/7199cc956a9e2e36bdb20ee75b3ac1c92a906d09))
* **bots:** clear a Bot's unread mark when its page is opened ([b86b722](https://github.com/markbang/cohub-mobile/commit/b86b722545d94f7cb9b4b70240e53332c6c19c0b))
* **bots:** deliver a message to the Bot before writing it to the Chat ([#242](https://github.com/markbang/cohub-mobile/issues/242)) ([1c6ff5c](https://github.com/markbang/cohub-mobile/commit/1c6ff5c3ac89073ea8519dd4fdcaf3801b734be1))
* **bots:** keep a Bot's page in place when a message is sent ([#243](https://github.com/markbang/cohub-mobile/issues/243)) ([5cffe93](https://github.com/markbang/cohub-mobile/commit/5cffe93624963c0fb88d45c6654ec4c35298c482))
* **bots:** keep a busy Bot quiet when a message is steered ([#237](https://github.com/markbang/cohub-mobile/issues/237)) ([81606a5](https://github.com/markbang/cohub-mobile/commit/81606a52453fc8a125ae86471a2dcf74aa2d4993))
* **bots:** keep cached Bot notes on the Bot's side and paint Bot rows from disk ([#232](https://github.com/markbang/cohub-mobile/issues/232)) ([93e85b8](https://github.com/markbang/cohub-mobile/commit/93e85b863055fdc30eac105539ffb23627c4b51b))
* **bots:** save each Bot's model and apply it to its turns ([#238](https://github.com/markbang/cohub-mobile/issues/238)) ([2e33ade](https://github.com/markbang/cohub-mobile/commit/2e33ade07adb13a0a9898c8b4aed6a9d41fb0f67))
* **bots:** show a Bot's live say on its side, after the question it answers ([#230](https://github.com/markbang/cohub-mobile/issues/230)) ([39bc842](https://github.com/markbang/cohub-mobile/commit/39bc84283aef307e1282276df0101b688b0103aa))
* **bots:** tell the Bot's say from the user's notes by meta.origin ([#228](https://github.com/markbang/cohub-mobile/issues/228)) ([8e58b07](https://github.com/markbang/cohub-mobile/commit/8e58b07c4b61a8202fae4273e31f96f1cabfef34)), closes [#227](https://github.com/markbang/cohub-mobile/issues/227)
* **config:** point API and gateway at cohub.live ([b42ec19](https://github.com/markbang/cohub-mobile/commit/b42ec1908ae1f31e6fa000840a3f0b7b17770e70))
* **config:** resolve API and gateway from JS so OTA keeps publishing ([701a970](https://github.com/markbang/cohub-mobile/commit/701a970ca7667bbfcfc3d2678a92f88a8938db82))
* **navigation:** open a repeated tap on the top screen once ([#236](https://github.com/markbang/cohub-mobile/issues/236)) ([1e759d3](https://github.com/markbang/cohub-mobile/commit/1e759d3da2bd7839ed342c71070c55e665e07b14))
* **ota:** fail the publish when a platform's update is not uploaded ([#249](https://github.com/markbang/cohub-mobile/issues/249)) ([ba965ba](https://github.com/markbang/cohub-mobile/commit/ba965ba30d504017f9344f0c9db80c31e2f86524))
* **ota:** find the installed release in one query so Android publishes are not skipped ([#246](https://github.com/markbang/cohub-mobile/issues/246)) ([885f713](https://github.com/markbang/cohub-mobile/commit/885f7131f2e564e88e76abfebc43ced264ee430f))
* **web:** composer drops browser textarea chrome, takes pasted or dropped files, sends on Enter ([#254](https://github.com/markbang/cohub-mobile/issues/254)) ([b684a25](https://github.com/markbang/cohub-mobile/commit/b684a254e5f81315d959b6caa4eb2db9b4d952ad))
* **web:** hug the tab bar to its two tabs and draw Android's glyphs ([#255](https://github.com/markbang/cohub-mobile/issues/255)) ([09026b2](https://github.com/markbang/cohub-mobile/commit/09026b28dfd11b4c107cee251ad86ace2696c08e))
* **web:** run the deep-link boot script after the asset tags resolve ([#257](https://github.com/markbang/cohub-mobile/issues/257)) ([9c639b7](https://github.com/markbang/cohub-mobile/commit/9c639b7306929cf18c7bf6adc1f1406b2f0a2ae9))
* **web:** stop pulling the chat back to the bottom while scrolling up ([#253](https://github.com/markbang/cohub-mobile/issues/253)) ([593862f](https://github.com/markbang/cohub-mobile/commit/593862f9d9413548bdbd5e2a30103fa9c73865c9))
* **web:** thin theme-aware scrollbars shown only on hover or while scrolling ([#256](https://github.com/markbang/cohub-mobile/issues/256)) ([cd3b914](https://github.com/markbang/cohub-mobile/commit/cd3b914d64f3f20789169a596486bf2bbe12b041))


### Performance

* **bots:** open a Bot's page from cache and read only its new notes ([#235](https://github.com/markbang/cohub-mobile/issues/235)) ([76b83e4](https://github.com/markbang/cohub-mobile/commit/76b83e40a835cf882541778ddcc1b6ab0da44356))
* **bots:** open a known Bot Chat without waiting on the network ([5df8def](https://github.com/markbang/cohub-mobile/commit/5df8def66f58b0a9341f291775cc993f4932ba4f))


### CI

* **ui:** switch the dev sign-in to password when it opens on an emailed code ([0a466ce](https://github.com/markbang/cohub-mobile/commit/0a466ce86faf9fe3b05fc5f9637926d150ded152))
* **ui:** switch the iOS dev sign-in to password when it opens on an emailed code ([#244](https://github.com/markbang/cohub-mobile/issues/244)) ([cc87cb4](https://github.com/markbang/cohub-mobile/commit/cc87cb412df8edce0522b0c792cb79946b06c15a))

## [2.3.13](https://github.com/markbang/cohub-mobile/compare/v2.3.12...v2.3.13) (2026-11-10)


### Features

* align with Cohub 13.16 ([#224](https://github.com/markbang/cohub-mobile/issues/224)) ([f49bb01](https://github.com/markbang/cohub-mobile/commit/f49bb013be89694c75162778dd466b1e0c111124))
* **android:** reuse warmed glass renderers and fade a select's menu in from its value ([#223](https://github.com/markbang/cohub-mobile/issues/223)) ([d90f50f](https://github.com/markbang/cohub-mobile/commit/d90f50fdada7eb617be295adb71b8c6371c6eaab))


### Fixes

* **android:** grow the select menu from its chevron, and end menus whose screen leaves view ([#219](https://github.com/markbang/cohub-mobile/issues/219)) ([6e62fc6](https://github.com/markbang/cohub-mobile/commit/6e62fc6a72416c2ec2aca9464d8c709a434de507))
* **android:** let taps through while a select menu closes ([#217](https://github.com/markbang/cohub-mobile/issues/217)) ([bab5c48](https://github.com/markbang/cohub-mobile/commit/bab5c48ec8363917171f93971514cd12887a3641))
* **android:** open selects as the screen's own menu instead of a Modal ([#222](https://github.com/markbang/cohub-mobile/issues/222)) ([566c8bc](https://github.com/markbang/cohub-mobile/commit/566c8bc2af894045aad244ff0982f4c594cbc8d8))
* **android:** warm the glass up after launch and stop drawing a disc on select menus ([#221](https://github.com/markbang/cohub-mobile/issues/221)) ([ce63fd5](https://github.com/markbang/cohub-mobile/commit/ce63fd5138929980bbf0a7b6671b897747e70878))

## [2.3.12](https://github.com/markbang/cohub-mobile/compare/v2.3.11...v2.3.12) (2026-11-09)


### Features

* **android:** draw menus as native Liquid Glass ([#214](https://github.com/markbang/cohub-mobile/issues/214)) ([5a24aeb](https://github.com/markbang/cohub-mobile/commit/5a24aeb2cc33ebb5d192fa09307f5de0c8e976b7))
* **landing:** redesign in the app's dark style with the latest screenshots ([349bcde](https://github.com/markbang/cohub-mobile/commit/349bcde678005362348cf0742f4fa5548794b591))


### Fixes

* **android:** draw the composer controls as glass and blur the composer under its menus ([5508bff](https://github.com/markbang/cohub-mobile/commit/5508bffaa551413419309520def089de44147053))
* **android:** fit the feedback sheet to its content and lift phone sheets once for the keyboard ([#212](https://github.com/markbang/cohub-mobile/issues/212)) ([d7d60d9](https://github.com/markbang/cohub-mobile/commit/d7d60d905038538b950a63ba90a6fa6bcd2cb6b3))
* **android:** keep tablet sheets steady over the keyboard and give full-height ones a height ([#211](https://github.com/markbang/cohub-mobile/issues/211)) ([e4f4d0a](https://github.com/markbang/cohub-mobile/commit/e4f4d0a550639d2e89e60a7a2f17cf38b5e4adb7))
* **android:** keep the tab bar while the Large Title collapses ([#215](https://github.com/markbang/cohub-mobile/issues/215)) ([2a5ad8b](https://github.com/markbang/cohub-mobile/commit/2a5ad8b4d8b9b8487bd8ad14cff476fbb94b70c4))
* **android:** let tablets turn from launch instead of letterboxing in landscape ([#203](https://github.com/markbang/cohub-mobile/issues/203)) ([d1bac47](https://github.com/markbang/cohub-mobile/commit/d1bac47d3671feb7e4e8496e0281c3e7d0c3e784))
* **android:** lock phones in MainActivity so tablets turn from launch ([#206](https://github.com/markbang/cohub-mobile/issues/206)) ([f20b02f](https://github.com/markbang/cohub-mobile/commit/f20b02fc2a70af2bc67fc153069f499947f73440))
* **android:** release tablets letterboxed in landscape without a native change ([#205](https://github.com/markbang/cohub-mobile/issues/205)) ([9326b13](https://github.com/markbang/cohub-mobile/commit/9326b139f3fc9a2769c1ceff19ccf3d5f24fd8fe))
* **landing:** bust the cached stylesheet so the redesign loads its own CSS ([4ecd9ce](https://github.com/markbang/cohub-mobile/commit/4ecd9ceada24adad439a2d105d0e24ac0c5e3e11))
* **space:** keep pressed bar buttons from clipping on the Space page ([73d2e91](https://github.com/markbang/cohub-mobile/commit/73d2e9169b661e6bf1216c5d83dbd66ca052cfce))
* **tablet:** focus the right pane's top screen so its data loads ([#208](https://github.com/markbang/cohub-mobile/issues/208)) ([31920f4](https://github.com/markbang/cohub-mobile/commit/31920f4a9504139f601120381607a5f5f059d65a))


### Performance

* **space:** keep the actions menu and Chats panel from redrawing the Space page ([#213](https://github.com/markbang/cohub-mobile/issues/213)) ([1834d46](https://github.com/markbang/cohub-mobile/commit/1834d46245cb1833187cb4b206341cd448d84add))


### Refactoring

* make implicit UI state machines explicit ([#207](https://github.com/markbang/cohub-mobile/issues/207)) ([997852b](https://github.com/markbang/cohub-mobile/commit/997852b3668e362f6e5f7adc72b9615711e6fbbf))


### Documentation

* **readme:** show the app screens as one composed image ([56f1bbb](https://github.com/markbang/cohub-mobile/commit/56f1bbb037ee8f42e6c684756d3548b7445c1e33))
* **release:** list the Android glass menu in the next native baseline ([#216](https://github.com/markbang/cohub-mobile/issues/216)) ([0de313f](https://github.com/markbang/cohub-mobile/commit/0de313fc5f2023e47cc30388daddf338343d2d2f))


### CI

* cache dependencies and build outputs, run checks beside exports and native builds ([#210](https://github.com/markbang/cohub-mobile/issues/210)) ([4a15e43](https://github.com/markbang/cohub-mobile/commit/4a15e434ac6e47d67cdb0943ddfe7c85df902fc5))
* **ota:** skip iOS publishes whose fingerprint differs from the released IPA ([#209](https://github.com/markbang/cohub-mobile/issues/209)) ([4013c26](https://github.com/markbang/cohub-mobile/commit/4013c268ac25e5027ecb76c7195834fffd7be1f1))

## [2.3.11](https://github.com/markbang/cohub-mobile/compare/v2.3.10...v2.3.11) (2026-11-08)


### Features

* **android:** match iOS 26 bar buttons, menus, Large Title swap, and tab bar minimize ([#192](https://github.com/markbang/cohub-mobile/issues/192)) ([0bd047b](https://github.com/markbang/cohub-mobile/commit/0bd047bb3af3c92873000427ee8127b52a6ca082))
* **android:** match iOS 27 menus, sheets, alerts and controls ([#196](https://github.com/markbang/cohub-mobile/issues/196)) ([66ad058](https://github.com/markbang/cohub-mobile/commit/66ad058e73a8f928cf624a6f92fa198eadd7f3bf))
* **chat:** respond in the UI first for sends, new Chats, and Space rows ([#194](https://github.com/markbang/cohub-mobile/issues/194)) ([ccb0e90](https://github.com/markbang/cohub-mobile/commit/ccb0e9065c1313f21e595fd16832251b31a56229))
* **debug:** record UI frame hitches and JS stalls in diagnostics ([#193](https://github.com/markbang/cohub-mobile/issues/193)) ([3894cc0](https://github.com/markbang/cohub-mobile/commit/3894cc0294c2d94bb2162f5d48b0c29632cc61d2))
* **tablet:** draw a Mail-style split layout in wide windows ([#199](https://github.com/markbang/cohub-mobile/issues/199)) ([488cf87](https://github.com/markbang/cohub-mobile/commit/488cf875427c37c16656f3db76d3e0fa5bc2a9c7))


### Fixes

* **android:** draw every menu as glass and open Chats with its search showing ([#201](https://github.com/markbang/cohub-mobile/issues/201)) ([85bdf7c](https://github.com/markbang/cohub-mobile/commit/85bdf7cd3380729b18a75ab6bb680f1a5673e55b))
* **android:** draw the Chats and Spaces filters, Me picker and attachment menu as iOS 27 does ([1fd40b3](https://github.com/markbang/cohub-mobile/commit/1fd40b3f17a56807f2aa780d0ab8f047708dfbde))
* **android:** draw the filter menus, Me picker and attachment menu as iOS 27 does ([#198](https://github.com/markbang/cohub-mobile/issues/198)) ([1fd40b3](https://github.com/markbang/cohub-mobile/commit/1fd40b3f17a56807f2aa780d0ab8f047708dfbde))
* **android:** match the iOS 27 glass, alerts, icons, bars and sheets ([#200](https://github.com/markbang/cohub-mobile/issues/200)) ([3a30792](https://github.com/markbang/cohub-mobile/commit/3a30792e3a96071aaca8624f41a36993da8d3680))
* **chat:** clear the refresh spinner when a released Chat orphans its refresh ([#191](https://github.com/markbang/cohub-mobile/issues/191)) ([4a63412](https://github.com/markbang/cohub-mobile/commit/4a63412ff6a854bf623265ca4ca22bf1a6c60258))
* **chat:** show the agent's latest output time on the live reply ([a32f43b](https://github.com/markbang/cohub-mobile/commit/a32f43b8ba36dded2356bbdcc213006d298f1600))


### Performance

* **realtime:** apply each Turn update once and skip unchanged ones in the Chats list ([#195](https://github.com/markbang/cohub-mobile/issues/195)) ([615a5f3](https://github.com/markbang/cohub-mobile/commit/615a5f3a42a18d75fdba89e199e0a6de60e12d15))


### CI

* **ui:** capture the in-app menus and record their motion ([#197](https://github.com/markbang/cohub-mobile/issues/197)) ([82b0591](https://github.com/markbang/cohub-mobile/commit/82b0591170877c7349fe445d2dc33e008b19a856))
* **ui:** snooze the Android in-app update offer before capturing ([97dd8a2](https://github.com/markbang/cohub-mobile/commit/97dd8a2b474d0434ad8f73dbdd7167d014e61f95))

## [2.3.10](https://github.com/markbang/cohub-mobile/compare/v2.3.9...v2.3.10) (2026-11-06)


### Features

* **android:** collapse tab-root Large Titles into the bar on scroll ([ed4cad0](https://github.com/markbang/cohub-mobile/commit/ed4cad0a3418702465a48808e8851079f1ab40cb))
* **android:** draw glyphs from Framework7 Icons, drawn after SF Symbols ([d4f4929](https://github.com/markbang/cohub-mobile/commit/d4f492929a43241253bfcd5e2ae5acba8958d794))
* **android:** draw iOS 26's soft scroll edge and Large Title collapse on tab roots ([#189](https://github.com/markbang/cohub-mobile/issues/189)) ([97c7a70](https://github.com/markbang/cohub-mobile/commit/97c7a70a71412df62e1155bf68c1a47e0300423e))
* **android:** draw Lucide glyphs to SF Symbols' size and weight ([dfeb669](https://github.com/markbang/cohub-mobile/commit/dfeb669fb32c773e99984d376e663b40c77445e9))
* **android:** draw text in Inter in place of SF Pro ([f5abc8d](https://github.com/markbang/cohub-mobile/commit/f5abc8daeb9444500cd68db353e9a9b585a6daa9))
* **android:** drive tab-root headers from the scroll on the UI thread ([fd92a7a](https://github.com/markbang/cohub-mobile/commit/fd92a7a2fdfef2b56872ffa78c01e51da1ca7ed8))
* **chat:** crop camera photos before attaching ([#185](https://github.com/markbang/cohub-mobile/issues/185)) ([d4398e6](https://github.com/markbang/cohub-mobile/commit/d4398e66daf183b797921d48fc1faf769919c526))
* **debug:** add Chat fixtures over the real timeline and chrome ([f0784cb](https://github.com/markbang/cohub-mobile/commit/f0784cb6fbe1b9d5d9b574f9f93680dc49070b5c))
* **debug:** print the native timeline's layout diagnostics on Chat fixtures ([69939c8](https://github.com/markbang/cohub-mobile/commit/69939c820494443063bc014d681ee07b317e68ce))
* **debug:** report the native timeline's setRows failures and state on Chat fixtures ([a6f9b93](https://github.com/markbang/cohub-mobile/commit/a6f9b937bf32deeef4d425cb946ef6a323745ee1))
* **debug:** show loaded fonts and Inter weight samples in the UI catalog ([bff612a](https://github.com/markbang/cohub-mobile/commit/bff612a4568c3769614abf93fef9ac64d7664747))
* **debug:** show the native timeline's state and first row frame on Chat fixtures ([04d3f92](https://github.com/markbang/cohub-mobile/commit/04d3f92b7051a22af31dac42becb420897f00468))
* **debug:** show the native timeline's viewport and content on Chat fixtures ([722d991](https://github.com/markbang/cohub-mobile/commit/722d991221cacb30e4a7fdfcd797a807baf2afde))
* **debug:** show the platform font load error in the UI catalog ([9cccd4a](https://github.com/markbang/cohub-mobile/commit/9cccd4aed429c0e5cdfd04d0bebc430f877ffed8))
* **ios:** draw tab-root Large Titles so they collapse on scroll ([943a682](https://github.com/markbang/cohub-mobile/commit/943a682403089b4278b33918a9b9f4fe3f415820))
* **ios:** use UIKit's Large Title on tab roots again ([#188](https://github.com/markbang/cohub-mobile/issues/188)) ([5c264e3](https://github.com/markbang/cohub-mobile/commit/5c264e39be0b65243b6680b780ac2926ed6715d5))
* **ui:** count Spaces per filter and explain Chat sources in their menus ([4bfe4c7](https://github.com/markbang/cohub-mobile/commit/4bfe4c78f1f835c0ab7917416a54a06ccf77463f))
* **ui:** draw Android controls to iOS 26 measurements and fix iOS bar insets ([e254bb8](https://github.com/markbang/cohub-mobile/commit/e254bb81a85c72d52ce750711af82cfe360c4013))
* **ui:** group menus into sections with checks and second lines ([c87d050](https://github.com/markbang/cohub-mobile/commit/c87d05045cbcc5144fe97b9d151f7ed97a377d49))


### Fixes

* **android:** load Inter as one family, and size sheets to their content ([27b4ed6](https://github.com/markbang/cohub-mobile/commit/27b4ed6fe01f4f0f3ecb05ab7d5d59a4e171c6a3))
* **android:** position Space panel pages with a transform only ([61c1260](https://github.com/markbang/cohub-mobile/commit/61c12603aef20f3008fd21c5002b338fcb7c1a70))
* **android:** stop the Space panel pager from scrolling to focused children ([ec5de79](https://github.com/markbang/cohub-mobile/commit/ec5de79fb99048f84e7fe16498bb5c5a97500567))
* **chat:** stop the Android pull from claiming drags on a pinned short chat ([#183](https://github.com/markbang/cohub-mobile/issues/183)) ([08e362c](https://github.com/markbang/cohub-mobile/commit/08e362ce846e5e18fb0b8bed203109b025a77244))
* **debug:** overlay the UI catalog menu over the whole screen ([cba72d2](https://github.com/markbang/cohub-mobile/commit/cba72d21a54ba6ec181e02145979dbe276372463))
* **fonts:** let expo-asset import React Native past Uniwind's shim ([8308ecf](https://github.com/markbang/cohub-mobile/commit/8308ecf6c47cde9f9f3e6ecff0500ced6a41b577))
* **ios:** bind Chat timeline rows before their type's first recycle ([#186](https://github.com/markbang/cohub-mobile/issues/186)) ([8584a88](https://github.com/markbang/cohub-mobile/commit/8584a8884e6cb7b96dda94a6c3e817030ebd4fd3))
* **ios:** bound context-menu rows to the row width so long previews truncate ([e2c75d4](https://github.com/markbang/cohub-mobile/commit/e2c75d45e0920a160f7d3378d908bb4ab9bd5bc9))
* **ios:** draw Chats with the JS list until the native timeline paints ([c139851](https://github.com/markbang/cohub-mobile/commit/c13985163bc74e5ad4ee363829714524ca7fe870))
* **ios:** hand UIKit each screen's main scroll view so the tab bar minimizes on scroll ([7f74252](https://github.com/markbang/cohub-mobile/commit/7f7425294d27bafc93ae1763bad169409e2885f4))
* **ios:** let tab-root Large Titles collapse on scroll ([4633a92](https://github.com/markbang/cohub-mobile/commit/4633a92e30dad8e23a3caafe7178b4e3f3d78203))
* **ios:** minimize the tab bar on scroll ([#187](https://github.com/markbang/cohub-mobile/issues/187)) ([7f74252](https://github.com/markbang/cohub-mobile/commit/7f7425294d27bafc93ae1763bad169409e2885f4))
* **ios:** pin context-menu rows to their width so long previews truncate ([3cc19eb](https://github.com/markbang/cohub-mobile/commit/3cc19eb0e373cea7f13904d353e63444e71bb16e))
* **ui:** draw the menu check in the glyph color, as iOS does ([f6518db](https://github.com/markbang/cohub-mobile/commit/f6518db6ca744fe31dff4dde7e4817b1dec989cc))
* **ui:** enter Android page sheets and alerts as UIKit does ([3ac4e33](https://github.com/markbang/cohub-mobile/commit/3ac4e33253aa6126b75365c10c340251c4baba22))
* **ui:** scale only Android chevrons to iOS sizes ([09cac35](https://github.com/markbang/cohub-mobile/commit/09cac35c9eea31538f7e5827a535d159ce003e6e))
* **ui:** size Android glyphs as SF Symbols fill their box ([d00dcaa](https://github.com/markbang/cohub-mobile/commit/d00dcaa0f63259241c554eee14f5f7ba8eb47bb3))
* **ui:** size short sheets to their rows and widen Android menus to UIKit's minimum ([ed09720](https://github.com/markbang/cohub-mobile/commit/ed097208cc8fd896488161886797aa2a7c28cfb2))


### Performance

* **ci:** check the iOS link prompt only after a flow's first link ([2acb118](https://github.com/markbang/cohub-mobile/commit/2acb11819d3faa4d89406a591d97da084e312673))


### Build

* **ios:** sign simulator builds to run locally so the keychain works ([4b4a6ca](https://github.com/markbang/cohub-mobile/commit/4b4a6ca16ee2c6b33bfcca786c2988327de012d8))


### CI

* **ui:** add side-by-side iOS and Android UI snapshots ([e727f9f](https://github.com/markbang/cohub-mobile/commit/e727f9f7980c32c1e9f59cd148e5ad8cc6f722fb))
* **ui:** align paired recordings on their first change and stop waiting on spinners ([aedd564](https://github.com/markbang/cohub-mobile/commit/aedd5645cc80cd8dbda37dcc884a73d3f999a2ac))
* **ui:** bring a minimized iOS tab bar back before tapping a tab ([6298861](https://github.com/markbang/cohub-mobile/commit/6298861f0a867ab27fe37aa6c1fa01db7497ba58))
* **ui:** cache Metro transforms across snapshot runs ([86755b1](https://github.com/markbang/cohub-mobile/commit/86755b12628d4eec10f75f510e5558cd88d47bbb))
* **ui:** cap each Maestro attempt at 30 minutes so a hung iOS run retries ([bae6c02](https://github.com/markbang/cohub-mobile/commit/bae6c02a2e553ce2ae3ad893a27c67d648981349))
* **ui:** capture a real Chat only once it has stopped opening ([cbb2bc4](https://github.com/markbang/cohub-mobile/commit/cbb2bc407d5e6413f6d6ff4b66d02832bda0da31))
* **ui:** capture Activity once its figures have loaded ([203c678](https://github.com/markbang/cohub-mobile/commit/203c678aaad34a13ea399872b417da264fae2202))
* **ui:** capture Chat fixtures and the page sheet, and steady the Android emulator ([20c17a7](https://github.com/markbang/cohub-mobile/commit/20c17a7cfd1b9a147a00127d560a76600c4b2727))
* **ui:** capture overlay screens last from a fresh launch ([4047c99](https://github.com/markbang/cohub-mobile/commit/4047c9937ac290e3d7e7817f043ef2df157aefd2))
* **ui:** capture scrolled tab roots and record scrolling on the main screens ([8d1e318](https://github.com/markbang/cohub-mobile/commit/8d1e318d43b2b1b5c2c40896384c810191edc619))
* **ui:** confirm iOS link prompts and open the catalog menu by id ([651d58d](https://github.com/markbang/cohub-mobile/commit/651d58d237f68a484b72ffe00bf7476bdebb5aed))
* **ui:** drop oversized logs instead of reading them for redaction ([af1c690](https://github.com/markbang/cohub-mobile/commit/af1c690abaedc82d65fe9dd955a282c3ef559344))
* **ui:** emit one Maestro document header per flow ([0846ff4](https://github.com/markbang/cohub-mobile/commit/0846ff44225dc603b43cbde4b089bdf4161cfc97))
* **ui:** expand a minimized iOS tab bar by tapping it ([48c95ec](https://github.com/markbang/cohub-mobile/commit/48c95ecce5b8e198021a3717c59cf05fb7cbd633))
* **ui:** keep Android 'not responding' dialogs off the snapshots ([ff75da0](https://github.com/markbang/cohub-mobile/commit/ff75da0eacfda610c1cdba42318f33b4d672a43c))
* **ui:** keep Maestro evidence and cache binaries when snapshots fail ([5c28288](https://github.com/markbang/cohub-mobile/commit/5c28288b23b648fa391365679b711be8ad73f1e6))
* **ui:** keep reloading until Metro serves the first bundle ([7dc77b3](https://github.com/markbang/cohub-mobile/commit/7dc77b342abc3856761ed8400097a84b24d3820c))
* **ui:** let the emulator settle after a theme switch and retry Maestro twice ([a5c20eb](https://github.com/markbang/cohub-mobile/commit/a5c20ebcfe7ba6a0cfdff1aca6dd8b5231eeb20e))
* **ui:** match each screen's ready text inside merged elements ([93c5205](https://github.com/markbang/cohub-mobile/commit/93c520513122c7c11c24ab1160ff95005946ac2f))
* **ui:** open the first Chat and Space by position ([67c4fb7](https://github.com/markbang/cohub-mobile/commit/67c4fb7dc632e0538f294abbde7a158f8cd0a363))
* **ui:** record interactions side by side and match the iPhone 17 Pro width ([df87168](https://github.com/markbang/cohub-mobile/commit/df87168b6d539a80dd2efa6ebdf42cbb2425dbff))
* **ui:** redact credentials in a step that also runs on cancel ([074a13a](https://github.com/markbang/cohub-mobile/commit/074a13a63bbbe5c16789e60f2f0f20b370bdb02f))
* **ui:** redact Maestro credentials, reload past a cold Metro, tap the terms checkbox ([2a11ef5](https://github.com/markbang/cohub-mobile/commit/2a11ef53cf1f40aee75c68aadda7defaf4c520ac))
* **ui:** retry a snapshot run once when Maestro's driver dies ([861fe46](https://github.com/markbang/cohub-mobile/commit/861fe46128a4b45352dfe809d379b43a02c0a2fc))
* **ui:** split UI snapshots into per-platform workflows ([8ec5aa7](https://github.com/markbang/cohub-mobile/commit/8ec5aa7d552fd8fe43565428a33dc92273ba7740))
* **ui:** tap each platform's first row and give a real Chat longer to open ([d8f4dea](https://github.com/markbang/cohub-mobile/commit/d8f4deae9f084e0d81f254ba1879e86134b0a09e))
* **ui:** upload Maestro debug output and allow a slow iOS driver start ([3ae825f](https://github.com/markbang/cohub-mobile/commit/3ae825f8f2c8a64d7ea6f24a3edea216fe578f99))
* **ui:** upload native cohub-diag log lines beside the logs ([9f7dc4b](https://github.com/markbang/cohub-mobile/commit/9f7dc4be6117b59313bfb26d2163d598a2220aa1))
* **ui:** wait for a row both platforms expose on Activity ([eda0728](https://github.com/markbang/cohub-mobile/commit/eda07280a488628ad975dfca771358dc20c9ba33))
* **ui:** wait for each screen's own text before capturing it ([6dcc190](https://github.com/markbang/cohub-mobile/commit/6dcc1909e3af44fdca85c42b938e74c52f2c310f))
* **ui:** wait for what a tap opens before capturing it ([7f90a26](https://github.com/markbang/cohub-mobile/commit/7f90a265cf672de12fa541345701976fa9eb74ab))
* **ui:** write Maestro screenshots inside its test output directory ([21e085a](https://github.com/markbang/cohub-mobile/commit/21e085acdf7975943b395d59373b6bb339b5f16a))

## [2.3.9](https://github.com/markbang/cohub-mobile/compare/v2.3.8...v2.3.9) (2026-11-04)


### Features

* **android:** preview the previous screen during the back gesture ([#179](https://github.com/markbang/cohub-mobile/issues/179)) ([5af4b39](https://github.com/markbang/cohub-mobile/commit/5af4b39ce9697e0772f54950e99782981618f0a6))
* apply t3code mobile lessons to lists, chat, and composer ([#177](https://github.com/markbang/cohub-mobile/issues/177)) ([40ba38f](https://github.com/markbang/cohub-mobile/commit/40ba38fbe72b69903297990297ad5d919eee6bf2))
* **chats:** mark unread Chats on this device ([696c3c4](https://github.com/markbang/cohub-mobile/commit/696c3c42ae9774246fcaa7d9b0f99d62a7f76529))
* **composer:** announce queueing a follow-up while a turn runs ([60a0145](https://github.com/markbang/cohub-mobile/commit/60a014563134a4fb58491fcbb97c7d930c0f3ba6))
* **composer:** show the thinking level beside the model name ([dfd60ec](https://github.com/markbang/cohub-mobile/commit/dfd60ec2d79a31aa58f1924666cb193975807934))
* **native:** add quick actions, image paste, and Android share into Cohub ([#178](https://github.com/markbang/cohub-mobile/issues/178)) ([485c44c](https://github.com/markbang/cohub-mobile/commit/485c44c96069a065c415cd9eaa4fe55a71a48281))
* **space:** regroup Space settings into native rows and menus ([9218944](https://github.com/markbang/cohub-mobile/commit/92189442b9374dd26693b3a3db0d8eeb1fc63c8a))


### Fixes

* **android:** route system back through JS navigation again ([#176](https://github.com/markbang/cohub-mobile/issues/176)) ([e91bbe2](https://github.com/markbang/cohub-mobile/commit/e91bbe28eb16b08a375b3d362e708a211894411d))
* **chat:** keep multi-image strips inside the bubble on Android ([#174](https://github.com/markbang/cohub-mobile/issues/174)) ([0a1ee51](https://github.com/markbang/cohub-mobile/commit/0a1ee5123861bd350c537033f4bf54b05fb04d74))
* **chats:** show Markdown row previews as plain words ([6aae36b](https://github.com/markbang/cohub-mobile/commit/6aae36b54a90e4e3275bd2dfabdfc2a32fdf662e))
* **links:** retarget the open Chat instead of stacking a copy ([4cd2746](https://github.com/markbang/cohub-mobile/commit/4cd2746bd0f10989306f0af3dfb3a8b818bde99e))
* **tabs:** show the Android tab bar again when the keyboard hides without a will-hide ([#180](https://github.com/markbang/cohub-mobile/issues/180)) ([51540eb](https://github.com/markbang/cohub-mobile/commit/51540eb45c2fded6518ba66da3902853bbf8e80d))
* **ui:** veil content behind the Android header bar ([abc668d](https://github.com/markbang/cohub-mobile/commit/abc668d080d7d1810bf4f19ebe6db54330bb3274))


### Refactoring

* **settings:** share grouped rows across settings screens ([ab6cdf4](https://github.com/markbang/cohub-mobile/commit/ab6cdf47f2790b96d5c723064b395be0e12cb23c))
* **ui:** share platform variant props with the base component ([8f314ac](https://github.com/markbang/cohub-mobile/commit/8f314ac1c5c9cac3fd365b58995b908b49d94889))

## [2.3.8](https://github.com/markbang/cohub-mobile/compare/v2.3.7...v2.3.8) (2026-11-03)


### Features

* **android:** offer cohub and node to device Runtimes, downloaded on demand ([#167](https://github.com/markbang/cohub-mobile/issues/167)) ([88c0378](https://github.com/markbang/cohub-mobile/commit/88c03787570bf9249340efec0e808740397d10ba))
* **chat:** render sandbox images referenced in agent replies ([#168](https://github.com/markbang/cohub-mobile/issues/168)) ([16d3cc0](https://github.com/markbang/cohub-mobile/commit/16d3cc0c9ae707e84cadcc623aa745b4638f9ac2))


### Fixes

* **android:** stop the Chat timeline crashing when its screen is popped ([#172](https://github.com/markbang/cohub-mobile/issues/172)) ([def3a1b](https://github.com/markbang/cohub-mobile/commit/def3a1b7c7f3febc86979cef66847b267e786b1c))
* **cache:** run local SQLite transactions one at a time ([#171](https://github.com/markbang/cohub-mobile/issues/171)) ([8643b9a](https://github.com/markbang/cohub-mobile/commit/8643b9a6c0882b66ce90ea786f69a53420db18af))
* **chat:** draw multi-image galleries on Android ([#173](https://github.com/markbang/cohub-mobile/issues/173)) ([cdb0387](https://github.com/markbang/cohub-mobile/commit/cdb0387ffa58c3e84352244e3f113df9b2c28bf8))
* **chat:** read message images and file links by workspace-relative path ([#170](https://github.com/markbang/cohub-mobile/issues/170)) ([fb22dd9](https://github.com/markbang/cohub-mobile/commit/fb22dd905354397de37f9487a8a10d2d03ba385e))

## [2.3.7](https://github.com/markbang/cohub-mobile/compare/v2.3.6...v2.3.7) (2026-11-02)


### Fixes

* **android:** keep the phone control helper alive past its adb launch ([#164](https://github.com/markbang/cohub-mobile/issues/164)) ([774c054](https://github.com/markbang/cohub-mobile/commit/774c0543ef9cadbd84a3f0dfd90bdf7efe87674b))
* **chat:** follow a reply sent from the tail and yield to scrolling away ([93d1d20](https://github.com/markbang/cohub-mobile/commit/93d1d20fe9e6e31411955d592a966fba7211c4cb))
* **chat:** keep live thinking steady and clip tool details ([67fa036](https://github.com/markbang/cohub-mobile/commit/67fa0368cf6594763a4ba9722724fb02f7f88e1a))

## [2.3.6](https://github.com/markbang/cohub-mobile/compare/v2.3.5...v2.3.6) (2026-11-02)


### Features

* **android:** add phone control alongside screen recording ([#163](https://github.com/markbang/cohub-mobile/issues/163)) ([77b955b](https://github.com/markbang/cohub-mobile/commit/77b955b2be2e001f2cee1917cb10c6601194b425))


### Fixes

* **chat:** keep the Android timeline's place and draw reply images ([#161](https://github.com/markbang/cohub-mobile/issues/161)) ([625a3e0](https://github.com/markbang/cohub-mobile/commit/625a3e0959f0b0eb4598fee12bf024c2fa3825d4))

## [2.3.5](https://github.com/markbang/cohub-mobile/compare/v2.3.4...v2.3.5) (2026-11-02)


### Features

* **about:** list open-source licenses with full texts ([e93b008](https://github.com/markbang/cohub-mobile/commit/e93b0087307bdee887c3da641fc305d5570ea90b))
* **chat:** draw the Chat timeline natively ([#160](https://github.com/markbang/cohub-mobile/issues/160)) ([5ec569b](https://github.com/markbang/cohub-mobile/commit/5ec569beda9ec38799f4d306f4c2ccad59619f68))
* **space:** edit the Space avatar from Space settings ([#155](https://github.com/markbang/cohub-mobile/issues/155)) ([0f7e58f](https://github.com/markbang/cohub-mobile/commit/0f7e58f1421fc2fc5abe996520b8c05541de4992))
* **ui:** grow drawn menus out of the control that opens them ([e4710bf](https://github.com/markbang/cohub-mobile/commit/e4710bf128d3463876e1b581c1739257357e51f3))


### Fixes

* **chat:** keep the timeline still while composer menus open and close ([#159](https://github.com/markbang/cohub-mobile/issues/159)) ([59beff7](https://github.com/markbang/cohub-mobile/commit/59beff7e7422bac5c31b57a1e5b7874e9be7771b))
* **chat:** let the title capsule use the space beside the back button ([#158](https://github.com/markbang/cohub-mobile/issues/158)) ([288fad1](https://github.com/markbang/cohub-mobile/commit/288fad18434c3076097c110faf2053036926ae34))
* **files:** render Markdown files with the native Markdown renderer ([#157](https://github.com/markbang/cohub-mobile/issues/157)) ([c88ea53](https://github.com/markbang/cohub-mobile/commit/c88ea53fef361acccfde003d1247fb3829df7b21))
* **markdown:** measure list spacer lines as tall as they are drawn ([#156](https://github.com/markbang/cohub-mobile/issues/156)) ([3c8d3ca](https://github.com/markbang/cohub-mobile/commit/3c8d3caef78f96096ec7d6018e94a0de24593d6f))
* **ui:** open drawn menus in place of the control that opens them ([03c0104](https://github.com/markbang/cohub-mobile/commit/03c0104f79980254aa15cc89efa6e1ef2e279a43))

## [2.3.4](https://github.com/markbang/cohub-mobile/compare/v2.3.3...v2.3.4) (2026-11-01)


### Features

* **chat:** draw top-level message headings on capsules at semibold ([44b39f6](https://github.com/markbang/cohub-mobile/commit/44b39f60ac3f1a2c3a6196dab843c972fe137997))
* **image-viewer:** add zoom, swipe to dismiss, and load states ([2a47a6b](https://github.com/markbang/cohub-mobile/commit/2a47a6b2135fb94c8af835b1afd125efaeae2491))
* **markdown:** restyle tables, code blocks, and the block menu ([f7fd7a2](https://github.com/markbang/cohub-mobile/commit/f7fd7a2800a955cbbced95f0efd4fe9d9b0976f5))
* **notifications:** skip the banner for the Chat on screen ([e43fde2](https://github.com/markbang/cohub-mobile/commit/e43fde2c17adcb0f7c07750a2102c9feef0a85ed))
* **work:** show in-app load, error, and crash states for Work pages ([182dee9](https://github.com/markbang/cohub-mobile/commit/182dee94c03b9d73143f4acce799dc7a3c137264))


### Fixes

* **a11y:** announce a connection outage once instead of as a live alert ([7e3eb34](https://github.com/markbang/cohub-mobile/commit/7e3eb34a1a94de301f2ea5d5f325ccb622ad0b47))
* **chat:** give failed sends one retryable bubble and steady chat feedback ([f94e935](https://github.com/markbang/cohub-mobile/commit/f94e935deae5a518b35b4465a2a886378136638c))
* **chat:** keep retried and accepted sends out of the cache, retry Space lookup ([9a93f2c](https://github.com/markbang/cohub-mobile/commit/9a93f2ca5d67c6f700ef33535a573826a215bf8e))
* **chat:** lift the timeline with the keyboard instead of resizing it ([#148](https://github.com/markbang/cohub-mobile/issues/148)) ([b6270fb](https://github.com/markbang/cohub-mobile/commit/b6270fb2fddb727d638e3bc405af5705cedd4e4c))
* **chat:** put the Chat title on a glass capsule instead of capsuling message headings ([6903cf0](https://github.com/markbang/cohub-mobile/commit/6903cf0b6d84cf2accb194634596223c9e40621f))
* **chat:** scroll the mention and slash menus, and title bold-line sections ([9c54a77](https://github.com/markbang/cohub-mobile/commit/9c54a770cfa57895f71534b5209d4557d44b5600))
* **chats:** release held row order on blur, momentum end, and a hold cap; keep forks under their parent ([01c5d79](https://github.com/markbang/cohub-mobile/commit/01c5d79ef30cdf068fe308c7876a9606543cca99))
* **data:** stage the app snapshot during render so same-commit mounts read it ([17f365f](https://github.com/markbang/cohub-mobile/commit/17f365fb93c0e52eb14bc0f4fdfe0a99c5d70d5e))
* **image-viewer:** page from shared state and keep the zoom target mounted ([d7a43cb](https://github.com/markbang/cohub-mobile/commit/d7a43cb57f0b17b6821cb86a2b6f96d5b1a6f5b2))
* **markdown:** keep the display math view through R8 on Android ([e6b7adc](https://github.com/markbang/cohub-mobile/commit/e6b7adccc814513172ea576d1576e3d3fa45e534))
* **motion:** calm frequent transitions and follow the Android keyboard early ([969be34](https://github.com/markbang/cohub-mobile/commit/969be34ddb422c8c5e2389ac34ab15cf131281bd))
* **screens:** correct list and detail states, money, and status labels ([b51fbf1](https://github.com/markbang/cohub-mobile/commit/b51fbf1d925a8d967e71b97b2b25b7cbc3a33932))
* **toast:** keep toasts above the keyboard and modals, dedupe repeats, and expire each one ([0da3ed8](https://github.com/markbang/cohub-mobile/commit/0da3ed80a8068faec4a9f43dd32b2d823ba3a246))
* **toast:** mark confirmations as success and the source filter failure as danger ([27b614a](https://github.com/markbang/cohub-mobile/commit/27b614a5cb2cf1000e520060bce293d3b160c2b8))
* **toast:** track holds per front card so a late or lost release cannot freeze expiry ([56151c6](https://github.com/markbang/cohub-mobile/commit/56151c6294d7555f4e2dbf6bc68beec2aa1f13a2))
* **ui:** cap text scaling in fixed controls and widen small touch targets ([c556467](https://github.com/markbang/cohub-mobile/commit/c556467b807948dab44f70e04ad0e20dd7fd9996))
* **ui:** format every USD amount as $1,234.50 in all languages ([9f5841f](https://github.com/markbang/cohub-mobile/commit/9f5841f2adfe6fb0b48b9dc6bdeaee4fb7bc3c66))
* **ui:** keep foreground chat registrations stacked, restart the order hold per drag, and settle sheet and zoom edge cases ([257224f](https://github.com/markbang/cohub-mobile/commit/257224f9a456fdb0aece2ea1f82d9cd837c5809e))
* **ui:** keep the image viewer color opt-out on the line the design check reads ([78c7e8e](https://github.com/markbang/cohub-mobile/commit/78c7e8e1893426da66db7fd11712c9cfb1ae1e41))
* **ui:** reset the sheet keyboard height on close and scope foreground chat clearing ([b519a7b](https://github.com/markbang/cohub-mobile/commit/b519a7b2f9e93a9c089f739fd66e8c70d3d00021))
* **ui:** wire toast viewports, foreground chat notifications, and merge follow-ups ([6c3724c](https://github.com/markbang/cohub-mobile/commit/6c3724cf6305fa3b9c378d45e1796664c448ac71))


### Performance

* **data:** split app context into stable actions and selector subscriptions ([71e88e8](https://github.com/markbang/cohub-mobile/commit/71e88e8e989f05b5eca6a5c0f34a2daf355fd16b))
* **ui:** run mascot and running-ring loops on the UI thread ([7fc8c54](https://github.com/markbang/cohub-mobile/commit/7fc8c545a44deb5b629a401b64d148c4c4971989))


### Refactoring

* **data:** move data fetching to TanStack Query and app state to Zustand ([d723c0f](https://github.com/markbang/cohub-mobile/commit/d723c0f54967355b612bc90aed365c72d1b7c5f3))

## [2.3.3](https://github.com/markbang/cohub-mobile/compare/v2.3.2...v2.3.3) (2026-10-31)


### Features

* **chat:** open on the latest turn and show replies full width ([#136](https://github.com/markbang/cohub-mobile/issues/136)) ([ce912ed](https://github.com/markbang/cohub-mobile/commit/ce912edc7009125dac23b1175150630c60165ea3))
* **landing:** refresh screenshots and brand with the new icon and UI ([3aae587](https://github.com/markbang/cohub-mobile/commit/3aae587fa2dbfb6981e31c016499db1776fa9ad4))
* **native:** ship the brand icon, keyboard-controller, and predictive back ([#144](https://github.com/markbang/cohub-mobile/issues/144)) ([c39c10f](https://github.com/markbang/cohub-mobile/commit/c39c10fb7dff07954e46a4a5ce610b8446309142))
* **ui:** adopt iOS system components and an icon-derived design ([#143](https://github.com/markbang/cohub-mobile/issues/143)) ([902a530](https://github.com/markbang/cohub-mobile/commit/902a530b9dbd099f9d5842600da054342a1cb223))
* **ui:** shape loading skeletons after the content they replace ([#134](https://github.com/markbang/cohub-mobile/issues/134)) ([565615b](https://github.com/markbang/cohub-mobile/commit/565615ba2c1de831262d1f30443b9d9f2868dbc3))


### Fixes

* **chat:** stop stream text from forcing synchronous renders ([#142](https://github.com/markbang/cohub-mobile/issues/142)) ([fa329ef](https://github.com/markbang/cohub-mobile/commit/fa329efb57e20d66e47f9dbf780e0b9acc20935c))
* **runtime:** allow thinking level selection for local harness models ([b1c4ed6](https://github.com/markbang/cohub-mobile/commit/b1c4ed6d450830a9763447370fc63b17dd18d23f))


### Documentation

* **readme:** show the app icon ([85f0f01](https://github.com/markbang/cohub-mobile/commit/85f0f01541ffb5b5aeb51427371ea09d05e48e9c))

## [2.3.2](https://github.com/markbang/cohub-mobile/compare/v2.3.1...v2.3.2) (2026-10-25)


### Features

* **brand:** ship the new app icon ([f8950ff](https://github.com/markbang/cohub-mobile/commit/f8950ffe3ba376c0b2511a59962ac92fdd665553))
* **chats:** nest forks three levels deep and fold busy fork groups ([d0afe18](https://github.com/markbang/cohub-mobile/commit/d0afe18c81fd61cd8c9c20993ccaebe80d554d3e))
* **media:** preview 3D models, video, and audio ([a72c5ad](https://github.com/markbang/cohub-mobile/commit/a72c5adc64c0501fc15ced49291bb23f5480a313))
* **motion:** animate dismissals for popovers, sheets, and composer glyphs ([012a340](https://github.com/markbang/cohub-mobile/commit/012a3408cad125548910ea1b48be85841b4f0878))
* **motion:** animate sheets and context menus out when their owner unmounts them ([acef5d5](https://github.com/markbang/cohub-mobile/commit/acef5d52bab77fe8a3efa8d2f723d8c529f252c7))
* **motion:** retract popovers into their anchor on close ([d581b66](https://github.com/markbang/cohub-mobile/commit/d581b6675890719e0a9364b4b232704a18c11467))
* **motion:** unfold popovers from their anchor and blur them out on close ([78bcaa7](https://github.com/markbang/cohub-mobile/commit/78bcaa77c44a62390b1dabbe096aeb230da2afb7))
* **saves:** browse Save changes, diffs, and files ([996bd6e](https://github.com/markbang/cohub-mobile/commit/996bd6efdfcfed6909c220c2ca7f980be8f180ad))
* **schedules:** create, edit, and review scheduled prompts ([1399694](https://github.com/markbang/cohub-mobile/commit/13996943dfea0e90e72acb79d407a4b78095a140))
* **space:** add the Space wallet, sandbox image, and startup script reports ([5171cee](https://github.com/markbang/cohub-mobile/commit/5171ceea27684b8db43a79e0bb619e61ef2ec4b2))
* **works:** host the App bridge in the Work web view ([b695492](https://github.com/markbang/cohub-mobile/commit/b695492b22eefa33f00d0a9db0c9c7b28134eec5))
* **works:** manage custom domains for published Works ([ed03334](https://github.com/markbang/cohub-mobile/commit/ed03334fa59ee8e03139676f0fd864d4148e543b))
* **works:** manage views, visibility, versions, access, and promotions ([63d6566](https://github.com/markbang/cohub-mobile/commit/63d65667decf0a8ba63d706175348b48b55f46e7))


### Fixes

* **chat:** keep the catch-up fade from stalling rows half-transparent ([ecfc93e](https://github.com/markbang/cohub-mobile/commit/ecfc93e4ce10f656908c6778c9b506ad0fd38608))
* **files:** keep editor line numbers and caret visible ([7bc608f](https://github.com/markbang/cohub-mobile/commit/7bc608ffb94388cfe781ac4086658a0f262b8824))
* **ios:** explain camera and microphone use by Works ([9618c40](https://github.com/markbang/cohub-mobile/commit/9618c406291369cd99c932c9b5ed49d90dc01873))
* **model-selector:** keep model rows from overlapping while the picker unfolds ([8fc4916](https://github.com/markbang/cohub-mobile/commit/8fc491623bcd8a8b10b81bbf7f93cf47a297c55e))
* **realtime:** settle client-initiated socket close on dead links ([8ab0ee4](https://github.com/markbang/cohub-mobile/commit/8ab0ee4c2454e2b35b1fb29181c36932cb1fef54))
* **rules:** publish user rules from the Home Space ([9934beb](https://github.com/markbang/cohub-mobile/commit/9934bebec99681ce169a710d13323a2c1799bc99))
* **tabs:** hide the rest icon under the selected tab's accent icon ([056eb0d](https://github.com/markbang/cohub-mobile/commit/056eb0d8311cf12d764b386284571b88fd7c968f))
* **ui:** forward scroll children through the refresh control ([3625c3d](https://github.com/markbang/cohub-mobile/commit/3625c3da42f098a748ec8e3c4cd4d7b240f49557))
* **ui:** use one pull-to-refresh indicator everywhere ([487539d](https://github.com/markbang/cohub-mobile/commit/487539d1997db98c3363864e2d6d501fc00cf25c))


### Documentation

* list the Space, Save, schedule, media, and Work features ([aa7237b](https://github.com/markbang/cohub-mobile/commit/aa7237b7674415da9694e728cc49680a3c5be4d7))


### Build

* **deps:** align Expo SDK 58 patch versions ([6599192](https://github.com/markbang/cohub-mobile/commit/65991922adadbcb8fe90a0c59ea7ddcf24b107a8))
* **deps:** upgrade @neta-art/cohub to 12.5.0 ([a1ce69f](https://github.com/markbang/cohub-mobile/commit/a1ce69ffddb86b795f7d0994db9152e8fcb9e528))
* **device-runtime:** build sandboxd from upstream 3886056 ([1196fc4](https://github.com/markbang/cohub-mobile/commit/1196fc438ea19f77d900ae1450a2165511790ad7))


### CI

* **audit:** accept the build-only zod advisory and drop the resolved braces entry ([ab118b7](https://github.com/markbang/cohub-mobile/commit/ab118b74c0c6904dd839b3aecffe7f09aaa4fee4))

## [2.3.1](https://github.com/markbang/cohub-mobile/compare/v2.3.0...v2.3.1) (2026-10-21)


### Features

* add Me tab and segmented Chats status filter ([a9b1158](https://github.com/markbang/cohub-mobile/commit/a9b11581e590c586cb2795fada7d716de02c777e))
* **appearance:** replace Config Space colors with accent presets ([8a293a9](https://github.com/markbang/cohub-mobile/commit/8a293a98965a294cb25c16f757a1517d93d7eb33))
* **chat:** show the catch-up while reopening a Chat and fade in new rows ([dd39db1](https://github.com/markbang/cohub-mobile/commit/dd39db124935f0c3ad83a4054e661ecdd3c272f2))
* **ui:** move Chats filters into the header and soften edge fades ([a8406a6](https://github.com/markbang/cohub-mobile/commit/a8406a6dcd086d83a86b86503d9c4d6071871f36))
* **ui:** replace spinners with one loader and consistent placement ([4735a2a](https://github.com/markbang/cohub-mobile/commit/4735a2a43f2b42320f3be92e2865e2b442801b4c))
* **ui:** simplify Chats and Spaces headers ([7885b6a](https://github.com/markbang/cohub-mobile/commit/7885b6a14945a5b8bde62afdae4ec07c0bb73290))
* **ui:** soften the top edge fade toward iOS soft scroll edge ([63f8dcf](https://github.com/markbang/cohub-mobile/commit/63f8dcfc833d39a2ec155b64cee62c34ebf3cfb1))


### Fixes

* **chat:** re-pin followed tail after a non-user scroll reset ([5067234](https://github.com/markbang/cohub-mobile/commit/506723412f2bc5d31adb38f5b5f60da56158b2a0))
* **chat:** stamp assistant replies with turn completion time ([e9e5392](https://github.com/markbang/cohub-mobile/commit/e9e5392bcfb0c6322221afeaf8118bbaa75bb8bb))
* **files:** edit highlighted code in a single native text input ([6c6dd35](https://github.com/markbang/cohub-mobile/commit/6c6dd35300f72691ade54aa1e8fe5ee499b6724e))
* **gestures:** stop failing cancelled gestures and upgrade gesture handler to 3.4.0 ([0a6a7c1](https://github.com/markbang/cohub-mobile/commit/0a6a7c14b052f820817178fb7dd2b2e71aea4967))
* **markdown:** vendor the renderer and fix CJK links and Android selection ([56fa766](https://github.com/markbang/cohub-mobile/commit/56fa766873bb23fafc46aa39980715a860c597e4))

## [2.3.0](https://github.com/markbang/cohub-mobile/compare/v2.2.21...v2.3.0) (2026-10-21)


### Features

* **about:** upload diagnostics to cfeed by default ([cb729db](https://github.com/markbang/cohub-mobile/commit/cb729db3b800d46292a0704494383a7f1f0fcfbe))
* **activity:** add trending leaderboards ([774f7ce](https://github.com/markbang/cohub-mobile/commit/774f7ce31424dd70bd39d752bc02e769a84ea04d))
* **chats:** cache Running scans and stop discovery when the filter is hidden ([d9a13bc](https://github.com/markbang/cohub-mobile/commit/d9a13bc8e59993b9f8fbe8340c23d4c202376be6))
* **chats:** show turn activity instead of an empty preview ([dc22adc](https://github.com/markbang/cohub-mobile/commit/dc22adc5c4c571bd1f1552f4df8d7c880370b924))
* **design:** add Uniwind with generated tokens and a runtime theme bridge ([df7f72d](https://github.com/markbang/cohub-mobile/commit/df7f72dc57e3252efff6c4e576511e5954fe3260))
* **design:** finish migrating chat, settings, debug, and the remaining components ([d80b7da](https://github.com/markbang/cohub-mobile/commit/d80b7daebb51e9fdf46d08ce793b19bd487613f6))
* **design:** finish the copy pass and guard the design system in CI ([38cf6cb](https://github.com/markbang/cohub-mobile/commit/38cf6cb22a326ae1d3187339f9b44cbd90282c35))
* **design:** give list rows back their breathing room ([a8cffea](https://github.com/markbang/cohub-mobile/commit/a8cffea7ccceea601589d5da36beb4154984925e))
* **design:** label the floating tabs ([3bb905f](https://github.com/markbang/cohub-mobile/commit/3bb905f3bce0daeb3eaf13e26230f0ccc33fb3d2))
* **design:** move shared primitives and the tab screens onto the design system ([d537d1b](https://github.com/markbang/cohub-mobile/commit/d537d1b0a9a175d43dac37607cc9105b0297d011))
* **design:** move sheets, pickers, composer menus, and auth onto primitives ([84d15f0](https://github.com/markbang/cohub-mobile/commit/84d15f04cda3e24d841af344790b14c4d967237d))
* **design:** move the composer, chat chrome, Appearance, and Space settings onto primitives ([4c6f845](https://github.com/markbang/cohub-mobile/commit/4c6f84502192f793f072cabef62293213736a424))
* **design:** move the Space stack, sheets, and settings screens onto tokens ([55962a7](https://github.com/markbang/cohub-mobile/commit/55962a7310912a1cc6356e579248e9d156a66a41))
* **design:** unify menus, About, Language, update surfaces, and Space panel filters ([90d30d9](https://github.com/markbang/cohub-mobile/commit/90d30d94939de65f86ecf6a9adae23eff5f5ce71))
* **diagnostics:** attach the last three launches with full interaction and network logs ([672cc30](https://github.com/markbang/cohub-mobile/commit/672cc30b4dbd6e68814d2cc9269b5af53db4843c))
* **feedback:** identify the app in the cfeed user agent ([d8acf78](https://github.com/markbang/cohub-mobile/commit/d8acf78128839eefa5fd26aed0a9087d9d9643f6))
* **feedback:** make diagnostics optional and allow attachments ([cc87c06](https://github.com/markbang/cohub-mobile/commit/cc87c06f99e4e228bbb37ea7442a2ab22ff6843f))
* **runtime:** group local harnesses and show their availability in the picker ([703b767](https://github.com/markbang/cohub-mobile/commit/703b767e2a9ae481033027591e1aef534a665952))
* **runtime:** support Claude Code and WorkBuddy harnesses with brand icons ([d49c7aa](https://github.com/markbang/cohub-mobile/commit/d49c7aaf32ad8fee8e4289bdefdd0ddc1091c737))
* **space:** add spec details and custom hibernation window ([bbce7f7](https://github.com/markbang/cohub-mobile/commit/bbce7f781a5583bc3643ff377c077cdfdb8fdea1))
* **ui:** adopt an iOS-style design language with native iOS controls ([6c6bb5b](https://github.com/markbang/cohub-mobile/commit/6c6bb5b526f95652a47e12584ee9fd5fe51abdc9))
* **updates:** preview OTA staging from the debug menu ([712e44f](https://github.com/markbang/cohub-mobile/commit/712e44fd107344abc31b6bc59a4e5e4354ceb942))


### Fixes

* **chat:** keep the bubble clock and read receipt on one row ([56dfd14](https://github.com/markbang/cohub-mobile/commit/56dfd1414dcfde1fd4be9eed4622e047d6aeaa88))
* **design:** address review findings before release ([2d6d015](https://github.com/markbang/cohub-mobile/commit/2d6d015e05503a1ee2e9fe287efcdaa3d9c13067))
* **design:** declare CSS imports without the generated expo-env types ([8ad2e51](https://github.com/markbang/cohub-mobile/commit/8ad2e512a2176228368eeb6d7b4e107d9be06b22))
* **design:** drop the untyped userSelect on the sheet drag handle ([1627411](https://github.com/markbang/cohub-mobile/commit/16274117e1c137e23a40f408ee3fe2f16ed0fe8b))
* **design:** keep the pin long-press attached and let the ramp own default weights ([04877ac](https://github.com/markbang/cohub-mobile/commit/04877ac469a3c19dafc1451465c03ba3383e2f8d))
* **feedback:** stream file parts without mutating File ([3d877f2](https://github.com/markbang/cohub-mobile/commit/3d877f24ed41e9573016e0655e5ccb2db824ef10))
* **feedback:** upload attachments through expo-fetch ([df8edaa](https://github.com/markbang/cohub-mobile/commit/df8edaa44fafc4e14784bbf07650504589624120))
* **ota:** keep staging branch code away from the publishing key ([1f52e4a](https://github.com/markbang/cohub-mobile/commit/1f52e4a8b61fd8b13e3b06c9134aa9cc3ee6ce4b))
* **ui:** keep conditional pill backgrounds rounded on Android ([a880b85](https://github.com/markbang/cohub-mobile/commit/a880b85c95c6ecb68741692e303d632128f89c15))


### Refactoring

* **design:** convert remaining token-exact styles to className ([a282ea5](https://github.com/markbang/cohub-mobile/commit/a282ea50503de237323c37f4f2017928461a9b90))


### Documentation

* **releasing:** match the channel button label and expo-updates recovery ([d04f636](https://github.com/markbang/cohub-mobile/commit/d04f6368678624162c37571503f50f2abe72a05e))
* **releasing:** state which OTA jobs run the selected commit ([8171f4e](https://github.com/markbang/cohub-mobile/commit/8171f4ec1b9234f9eb637a612fa6b813faffa9a7))

## [2.2.21](https://github.com/markbang/cohub-mobile/compare/v2.2.20...v2.2.21) (2026-10-16)


### Features

* **new-chat:** add Space search and recent-first ordering to the picker ([f33ed7e](https://github.com/markbang/cohub-mobile/commit/f33ed7ecc06fe05f237173804dda4d61693fac38))
* **settings:** group the settings home into inset cards ([f2fc775](https://github.com/markbang/cohub-mobile/commit/f2fc7752ef4c29d47eedf057f125ed98d6be442f))


### Fixes

* **ci:** build the app scheme instead of the first Pods scheme ([b3d1e83](https://github.com/markbang/cohub-mobile/commit/b3d1e8355fdd6e7b5afc07d31b7b9fee844b381d))
* **ci:** require a single Xcode project when resolving the scheme ([50bbca9](https://github.com/markbang/cohub-mobile/commit/50bbca9ae09a654cb9c24201149ba5cc7257e353))
* **landing:** resolve Android download from app-scoped Yaota catalog ([31e0071](https://github.com/markbang/cohub-mobile/commit/31e0071d355578038a3d43313e68813e414dbaea))
* **realtime:** retry stopped sockets and float the connection banner ([e4c296b](https://github.com/markbang/cohub-mobile/commit/e4c296b3361dcb1e72ac658e1b5c0ec22ab5c999))


### Documentation

* **agents:** add a native-modules skill for OTA-safe native changes ([45b377b](https://github.com/markbang/cohub-mobile/commit/45b377b272a5a2b7fc18dec23104760b746339ff))


### CI

* bump setup-go and download-provisioning-profiles to v7 ([0b649df](https://github.com/markbang/cohub-mobile/commit/0b649df3ab9edd9724643d97ef33417ae77b58b1))
* **dependabot:** hold TypeScript minors for typescript-eslint ([bf37289](https://github.com/markbang/cohub-mobile/commit/bf372897f4ab5d8b301cdbf67e8a69ad40a6c588))
* **dependabot:** limit SDK-aligned groups to patch updates ([6909a64](https://github.com/markbang/cohub-mobile/commit/6909a6425bb8b4b61b876bc96537da7bb6d5617f))

## [2.2.20](https://github.com/markbang/cohub-mobile/compare/v2.2.19...v2.2.20) (2026-10-14)


### Features

* **chat:** link prompted chats to their caller ([24ff985](https://github.com/markbang/cohub-mobile/commit/24ff98518f638a4d186a194792ac95de955c8665))
* **chats:** group forked Chats under their parent and mark the fork point ([00ed6dd](https://github.com/markbang/cohub-mobile/commit/00ed6dd8868c5109dec7abfb1b5871e86c90cc45))


### Fixes

* **chat:** require a horizontal swipe to open space panels ([31ee52b](https://github.com/markbang/cohub-mobile/commit/31ee52badc5a3e99ba7ee18791d72cd43e8f42d9))
* **ios:** tighten the floating tab bar's bottom inset ([44e09c2](https://github.com/markbang/cohub-mobile/commit/44e09c229d6dc2e54f356f77a92843bdcb96e597))
* **ota:** verify Android source against the released native baseline ([31e436f](https://github.com/markbang/cohub-mobile/commit/31e436f88ad66b31cd3182c30df7ca40509b4c62))

## [2.2.19](https://github.com/markbang/cohub-mobile/compare/v2.2.18...v2.2.19) (2026-10-13)


### Features

* **mobile:** share Config Space colors and control idle runtime keep-alive ([8288e15](https://github.com/markbang/cohub-mobile/commit/8288e1548fa63b0bbde3b63602389b2b4618399b))

## [2.2.18](https://github.com/markbang/cohub-mobile/compare/v2.2.17...v2.2.18) (2026-10-12)


### Features

* **android:** keep the process foreground while screen control is on ([a0b75ae](https://github.com/markbang/cohub-mobile/commit/a0b75ae0c7fc292273c04bbf017ed2562da79208))


### Fixes

* **android:** stop the screen-capture crash and log why control turns off ([a150d3e](https://github.com/markbang/cohub-mobile/commit/a150d3ed30465e753d66f9a79fc4f0660f60a52a))

## [2.2.17](https://github.com/markbang/cohub-mobile/compare/v2.2.16...v2.2.17) (2026-10-12)


### Features

* **android:** manage this device's Spaces from the Spaces tab ([25ce79d](https://github.com/markbang/cohub-mobile/commit/25ce79d71b0a1e580c66871effc13d6023a9fc41))
* **chats:** follow Chat status from user-room realtime events ([0f68609](https://github.com/markbang/cohub-mobile/commit/0f68609bce90f075052718a55a822c788bc35981))
* **chats:** keep Running current from realtime Turn state ([9acd657](https://github.com/markbang/cohub-mobile/commit/9acd657ea3fa4f150cc271b1898a430331a4ed93))


### Fixes

* **android:** keep screen control enabled after the app is swiped away ([52f6911](https://github.com/markbang/cohub-mobile/commit/52f6911e397a78ce37120940b907653d634525f7))
* **android:** restart the file bridge when the Runtime relay recovers ([10aa1d7](https://github.com/markbang/cohub-mobile/commit/10aa1d7873818cae993ff2bb4def19dc62939423))

## [2.2.16](https://github.com/markbang/cohub-mobile/compare/v2.2.15...v2.2.16) (2026-10-10)


### Features

* **android:** share this screen with a Space the device serves ([e3978dc](https://github.com/markbang/cohub-mobile/commit/e3978dc3bc2d731953045ec2c8f21c0eadec7aab))


### CI

* **ios:** stop distributing to external TestFlight testers ([2488f3c](https://github.com/markbang/cohub-mobile/commit/2488f3c66f8a1a3436672c3c151fc6b18623cb5d))

## [2.2.15](https://github.com/markbang/cohub-mobile/compare/v2.2.14...v2.2.15) (2026-10-10)


### Features

* add space/app editing, activity heatmap, and settings enhancements ([8123a18](https://github.com/markbang/cohub-mobile/commit/8123a18fcb6c98567bcecee9150917d2db88499b))
* **android:** serve device folders as a Space's local Runtime ([05432c4](https://github.com/markbang/cohub-mobile/commit/05432c450b9aadc03d990a7672617ea9425929ca))
* **android:** use app-scoped Yaota APK catalogs ([16229eb](https://github.com/markbang/cohub-mobile/commit/16229eb9e30606da99a3618aedc0713d4f6bd730))
* **chat:** add local harness selection ([9b58a25](https://github.com/markbang/cohub-mobile/commit/9b58a25631d060e744c0e14a9c98721818923045))
* **chat:** mention Spaces with @ in the composer ([0b91b01](https://github.com/markbang/cohub-mobile/commit/0b91b01dd940ad5f084599b0267c579ba0cfb61a))
* **chat:** persist drafts and keep new chats in place ([a0d213e](https://github.com/markbang/cohub-mobile/commit/a0d213eb183cf7259512617eca997abb4801ced1))
* **chat:** run slash commands from the composer ([bf3fcbb](https://github.com/markbang/cohub-mobile/commit/bf3fcbbc6d6ace44f5d27509814cfea1000da2ba))
* **landing:** redesign mobile app landing page ([4c209a6](https://github.com/markbang/cohub-mobile/commit/4c209a6f8de2aedd2abbc949d37ca36441f4a431))
* **mobile:** improve chat and file interactions ([6aad7ef](https://github.com/markbang/cohub-mobile/commit/6aad7ef9711dccac1947aee063bc4ca8d24d81bc))
* **model-selector:** reveal hidden models by exact id query ([94e41aa](https://github.com/markbang/cohub-mobile/commit/94e41aacffba96b1dffc94561bd5256ad2c0644d))


### Fixes

* add mod installation and improve task navigation ([9497d29](https://github.com/markbang/cohub-mobile/commit/9497d292eaf0b1fdc2f3afdee45f60b9e9e58dc2))
* **android:** scope Yaota APK checks to Cohub app ([0ec9018](https://github.com/markbang/cohub-mobile/commit/0ec90187f88deb3204f79afdc005ed146cb249e2))
* **android:** use standalone Yaota APK catalog endpoint ([1fa9744](https://github.com/markbang/cohub-mobile/commit/1fa97444c55444e9519fe0178a04258439313b0d))
* change activity heatmap to GitHub-style daily view ([51236e4](https://github.com/markbang/cohub-mobile/commit/51236e405edce87f24aca257443bfd8301ff0b51))
* **chats:** compact filter labels and source control ([a2d94ae](https://github.com/markbang/cohub-mobile/commit/a2d94ae7456ff29c56167de4b1bfc5b313d190c8))
* **chats:** prevent list scroll jumps after session updates ([3b89098](https://github.com/markbang/cohub-mobile/commit/3b8909822de571d024535cb6741d4b4f04557a01))
* **ios:** assign beta groups through the documented group-side endpoint ([adae084](https://github.com/markbang/cohub-mobile/commit/adae0840f87601aa078aef7a79e70752437f3aad))
* **ios:** assign the beta group without the forbidden read-back ([6d73a1f](https://github.com/markbang/cohub-mobile/commit/6d73a1fea7ae813080faf1dc39715ac498c91bd8))
* **ios:** backdate the App Store Connect token iat by 60s ([84a3c05](https://github.com/markbang/cohub-mobile/commit/84a3c05ceb6f58dea983a2dbf9d8b6d96a0fccbf))
* **ios:** drop the page limit the builds lookup rejects ([c0dc3c3](https://github.com/markbang/cohub-mobile/commit/c0dc3c304d4fe4e3644808bee906f36c912b1376))
* **ios:** drop the remaining page limits ASC rejects ([1e002b9](https://github.com/markbang/cohub-mobile/commit/1e002b9ca25646594c9b1374a06ee4d6dc71ac25))
* **ios:** ignore zero-origin keyboard frames on resume ([f0bb8f9](https://github.com/markbang/cohub-mobile/commit/f0bb8f977ef98dbc792986d0488402daf24c867e))
* **ios:** sign the App Store Connect token exactly like apple-actions ([6d55a16](https://github.com/markbang/cohub-mobile/commit/6d55a1651d6b4fe5035512ab884f8a7f99ec212c))
* **mobile:** repair navigation guards and page state handling ([47df5f4](https://github.com/markbang/cohub-mobile/commit/47df5f429629468b7301d284ad6441b2dd807874))
* **space:** repair mod installation and activity display ([242645f](https://github.com/markbang/cohub-mobile/commit/242645f432fa13715256197c6a2f8bccf2ed11ba))
* suppress session status errors during background app resume ([c4c949f](https://github.com/markbang/cohub-mobile/commit/c4c949f31061e39cdfc9ddc7c755e812c94a85d5))
* **ui:** unify rounded chat and space filters ([86bcbba](https://github.com/markbang/cohub-mobile/commit/86bcbbac68f4b1096d2700bc63b30072adfb3ec8))
* update workflow tests and add safe activity API checks ([dcd1b75](https://github.com/markbang/cohub-mobile/commit/dcd1b7537a480b5e8ee67f6a9773f0ddec198e64))


### Performance

* optimize task detail and activity heatmap performance ([88fcd81](https://github.com/markbang/cohub-mobile/commit/88fcd81ecb683548e2a44ebb67898109039c725b))


### Build

* **deps:** upgrade @neta-art/cohub to 9.0.0 ([ac1b99d](https://github.com/markbang/cohub-mobile/commit/ac1b99dec1f1467f1a75a3399cd15f02bd427b66))


### CI

* **audit:** patch vulnerable lockfile deps and gate on unaccepted advisories ([b0df613](https://github.com/markbang/cohub-mobile/commit/b0df6138df1ba4e5a2f4f0ddc74926b97addad61))
* **ios:** add a distribute-only rerun for the external TestFlight group ([2605233](https://github.com/markbang/cohub-mobile/commit/2605233d1dbb3356e6b869926ecc6ca01b7341c0))
* **ios:** diagnose the App Store Connect token rejection ([21a1754](https://github.com/markbang/cohub-mobile/commit/21a1754b1f5992b70e93a6ae3674e76aae4d1fe2))
* **ios:** pass the App Store secrets under the names the beta script reads ([beb01d7](https://github.com/markbang/cohub-mobile/commit/beb01d76edc005c159a824ebd33d4f1c2419a8dc))
* **ios:** run the distribute-only rerun against main's script ([31cfbca](https://github.com/markbang/cohub-mobile/commit/31cfbcac4bd58bf2c5a46163a874f83f4f604a9e))
* **ota:** retry transient publish failures ([a965615](https://github.com/markbang/cohub-mobile/commit/a9656153a85be2f1c68e176debb431c756a33057))

## [2.2.14](https://github.com/markbang/cohub-mobile/compare/v2.2.13...v2.2.14) (2026-09-18)


### Features

* **diagnostics:** keep recent sessions and export them all ([df1e5db](https://github.com/markbang/cohub-mobile/commit/df1e5db65bf5933f566c4161f3aa2c37b3b5e6ec))


### Fixes

* **chat:** keep inline code readable on user bubbles ([d4ae23a](https://github.com/markbang/cohub-mobile/commit/d4ae23a4e8ba510a7cdbf19c4b468e7e36ecdaaf))
* **composer:** auto-expand the editor for a long dictation ([c7c603c](https://github.com/markbang/cohub-mobile/commit/c7c603cc96631178a327686a905a570b595777ea))
* **composer:** expand on the dictation append, not on active recording ([a32cd65](https://github.com/markbang/cohub-mobile/commit/a32cd6536f8337879f1dd738c67f2b95848950d4))
* **composer:** keep the voice-appended tail in view ([eb09eb6](https://github.com/markbang/cohub-mobile/commit/eb09eb62bdf71b18b91df08d56bc4e673a8861a7))
* **composer:** unstick dictation growth with a text-derived height ([0892a77](https://github.com/markbang/cohub-mobile/commit/0892a77ca442deb55929f38b6f27999e54d25acb))
* **e2e:** stream logcat to disk instead of buffering it ([419396e](https://github.com/markbang/cohub-mobile/commit/419396e25f02d3245cb4628d525ced4d0bb6e383))
* **landing:** stop scroll reveals from flashing into view ([254c39b](https://github.com/markbang/cohub-mobile/commit/254c39b556fb8bb2551e41c7b927de412146a43a))
* **space:** preload the chat and files panels behind the pager ([962d316](https://github.com/markbang/cohub-mobile/commit/962d31691e45a1c292fbc93531ac3de194469e9d))
* **space:** recover a swallowed panel seed ([58385d3](https://github.com/markbang/cohub-mobile/commit/58385d365c279bb4614b2d3541ecccd5be3ee045))
* **ui:** guard native text, measurement, and paging callbacks ([40d58d2](https://github.com/markbang/cohub-mobile/commit/40d58d27411391e3c5e0a63861d74ee78ec8f5d3))


### Refactoring

* **e2e:** separate the source fingerprint from the embedded runtime ([7d1be28](https://github.com/markbang/cohub-mobile/commit/7d1be28596c1575d8ade12f65bb105c0b9f19564))


### CI

* **e2e:** enable KVM before booting the emulator ([03bc463](https://github.com/markbang/cohub-mobile/commit/03bc4634b7d3641646dc570e830f4cbeb36c965b))
* **e2e:** run the Android device flows after Publish OTA ([bb014fc](https://github.com/markbang/cohub-mobile/commit/bb014fcae646ec2b30bf1d88d3949d90a952fb10))
* **e2e:** skip the device run until an E2E account is configured ([b12a250](https://github.com/markbang/cohub-mobile/commit/b12a2504f3f704863abc1574c19f40fe06549f34))
* **ios:** distribute TestFlight builds to the external beta group automatically ([ab5c3ec](https://github.com/markbang/cohub-mobile/commit/ab5c3ec2cc61851d410efd62a4669875d43b5776))

## [2.2.13](https://github.com/markbang/cohub-mobile/compare/v2.2.12...v2.2.13) (2026-09-17)


### Features

* **android:** add version-level APK release notes ([c4a4320](https://github.com/markbang/cohub-mobile/commit/c4a43207156acebdf52ffc0eebe949a85e37bbde))
* **auth:** select the sign-in environment on the login screen ([1059ea3](https://github.com/markbang/cohub-mobile/commit/1059ea3b454df54ccbb3bc4d6b630c9c8210a97c))
* **chat:** animate attachments and queued followups ([5b6ac2e](https://github.com/markbang/cohub-mobile/commit/5b6ac2ead0ed74b130fceaac445a637fc24f74ba))
* **space:** load resources and pin state progressively ([7bcddbf](https://github.com/markbang/cohub-mobile/commit/7bcddbf468f0726db7d383c399029ae1799de47b))
* **sync:** add realtime Space and running discovery ([6786839](https://github.com/markbang/cohub-mobile/commit/67868393e23aab115625c23726ef2d7ba22ea991))


### Fixes

* **app:** stabilize live lists and space panels ([cdde929](https://github.com/markbang/cohub-mobile/commit/cdde929fcff2fa28e068a65a7aab3c0209717663))
* **auth:** avoid a loading flash when switching sign-in environment ([16b6630](https://github.com/markbang/cohub-mobile/commit/16b66303aa82295b5037795340b68a9c9a8e05ab))
* **auth:** ignore the Logto redirect URL after sign-in ([57e4bc9](https://github.com/markbang/cohub-mobile/commit/57e4bc9aef5e3dba8e11df5e5b71a351237b673b))
* **auth:** show the sign-in environment picker in every build ([0d29018](https://github.com/markbang/cohub-mobile/commit/0d2901859b55f863cba44375ef7ccb8d177efe2c))
* **auth:** sign in again when the session is rejected ([9fdb92f](https://github.com/markbang/cohub-mobile/commit/9fdb92f86fdd6834eb848cee41569d634f42d73f))
* **browser:** open in-app Custom Tabs in the app task ([08af0c9](https://github.com/markbang/cohub-mobile/commit/08af0c9e5f0615537dc61888fd46430b5b88d14c))
* **chat:** keep the streaming tail through fast token bursts ([#97](https://github.com/markbang/cohub-mobile/issues/97)) ([17b2ce7](https://github.com/markbang/cohub-mobile/commit/17b2ce711900c19a4649dad6eb10fc0e00edfc9f))
* **chat:** recover the streaming tail when opening a chat mid-stream ([0abca71](https://github.com/markbang/cohub-mobile/commit/0abca71f1e0020392621166156dc8993ea5523c8))
* **chat:** stop send-time gray screen from stale row layouts ([c107cbd](https://github.com/markbang/cohub-mobile/commit/c107cbdfe5261143fafafd9301281385c4e89671))
* **ci:** ignore vendored landing scripts ([c57417f](https://github.com/markbang/cohub-mobile/commit/c57417fe898bf0f1c7f7fb55f5ed6eee2ec5a83a))
* **diagnostics:** export the crashed session after a freeze ([8efc4cb](https://github.com/markbang/cohub-mobile/commit/8efc4cb38133f49f464fe2565a2e11ea71a2f7e6))

## [2.2.12](https://github.com/markbang/cohub-mobile/compare/v2.2.11...v2.2.12) (2026-09-15)


### Features

* **android:** download in-app APKs from Yaota ([f19f2dc](https://github.com/markbang/cohub-mobile/commit/f19f2dc1ce9899b026d69b66954570093f303993))
* **android:** download in-app APKs from Yaota ([#83](https://github.com/markbang/cohub-mobile/issues/83)) ([7d7b70c](https://github.com/markbang/cohub-mobile/commit/7d7b70c911ce24437203e17d6a30e5b6f0f47ae5))
* **chat:** filter global Chats by source ([2c7bc57](https://github.com/markbang/cohub-mobile/commit/2c7bc57ef943357d37b84f2d7f807f53fbb055b0))
* **chat:** polish message bubble sending flow ([2f13159](https://github.com/markbang/cohub-mobile/commit/2f1315952a518c78bd45419de3d9abee6b1e6f7b))
* **ota:** publish verified binary deltas through Yaota ([e7b2e07](https://github.com/markbang/cohub-mobile/commit/e7b2e07607c2b952d714e1b200b14554ea1314d4))


### Fixes

* **chat:** keep overflowing code-block swipes off the panel ([4187a80](https://github.com/markbang/cohub-mobile/commit/4187a803d7e8271fe73bd48be2efdbdaedf93fb9))
* **chat:** keep overflowing code-block swipes off the panel ([#85](https://github.com/markbang/cohub-mobile/issues/85)) ([a4bd04e](https://github.com/markbang/cohub-mobile/commit/a4bd04e281a090e44bc379a88ebba6f1fb511627))
* **chat:** paint the destination chat on the first open frame ([1482df8](https://github.com/markbang/cohub-mobile/commit/1482df82d19386e227f79b9ca7d66b3ecafb2191))
* **chat:** paint the destination chat on the first open frame ([#92](https://github.com/markbang/cohub-mobile/issues/92)) ([98b3e0f](https://github.com/markbang/cohub-mobile/commit/98b3e0f3c50a42ccc9fef5817e478d07a26d09fe))
* **chat:** stop opening onto the space Chats panel ([bc17649](https://github.com/markbang/cohub-mobile/commit/bc17649e3fe339a44a52e8d1b3d8a605ec678895))
* **chat:** stop opening onto the space Chats panel ([#94](https://github.com/markbang/cohub-mobile/issues/94)) ([b3077c4](https://github.com/markbang/cohub-mobile/commit/b3077c409f773bc209c6300df353583e8e1b6efd))
* **chat:** stop the timeline jittering after opening a Chat ([1126996](https://github.com/markbang/cohub-mobile/commit/1126996b563f6bd40552db6d3c74847ee177fd2a))
* **chat:** stop the timeline jittering after opening a Chat ([#86](https://github.com/markbang/cohub-mobile/issues/86)) ([f0b0bb8](https://github.com/markbang/cohub-mobile/commit/f0b0bb847acd0876acdb9b2976177991a68b44d3))
* **ci:** validate the locked Expo baseline and update SDK 57 patches ([4f62907](https://github.com/markbang/cohub-mobile/commit/4f62907a7c2f717e3246ba264b589b1fa7a82e07))
* **ui:** size action menus to their content ([3a582ed](https://github.com/markbang/cohub-mobile/commit/3a582eddfe78fced6de741478f2b559292e80f8c))


### CI

* copy GitHub Release APKs onto Yaota ([7886d7b](https://github.com/markbang/cohub-mobile/commit/7886d7b30c4991dba55cac06dea4df3a6d89cc78))
* copy GitHub Release APKs onto Yaota ([#89](https://github.com/markbang/cohub-mobile/issues/89)) ([74f2ea3](https://github.com/markbang/cohub-mobile/commit/74f2ea3946c67ceb62f524bf7b286d2c8dad4051))
* drop the Yaota APK GitHub Action ([ab11e33](https://github.com/markbang/cohub-mobile/commit/ab11e33150f250bfc80601699d213d5408087f39))
* drop the Yaota APK GitHub Action ([#90](https://github.com/markbang/cohub-mobile/issues/90)) ([cf6d982](https://github.com/markbang/cohub-mobile/commit/cf6d9825675df10281ae556ab5d03d833a021936))
* parallelize bundles and keep the Gradle caches warm ([#93](https://github.com/markbang/cohub-mobile/issues/93)) ([6d5532e](https://github.com/markbang/cohub-mobile/commit/6d5532e52ada8096430802969fa6c9c3e10ecaac))
* parallelize bundles and key Gradle caches on the lockfile ([cd2ee1a](https://github.com/markbang/cohub-mobile/commit/cd2ee1abb11897c6952ab61ebc630aa7b6ae432d))
* publish tagged Android APKs to Yaota ([4932ce7](https://github.com/markbang/cohub-mobile/commit/4932ce7f50232b69d4f7cbeec50c10b0d51f6600))
* publish tagged Android APKs to Yaota ([#91](https://github.com/markbang/cohub-mobile/issues/91)) ([819be80](https://github.com/markbang/cohub-mobile/commit/819be801c90dc4d72a035960f0b0987509dc903a))
* stop compiling native debug builds on pull requests ([958dfed](https://github.com/markbang/cohub-mobile/commit/958dfed94af4db0bc75d887f9e99f01e8c2030b1))
* stop compiling native debug builds on pull requests ([#88](https://github.com/markbang/cohub-mobile/issues/88)) ([c3e9148](https://github.com/markbang/cohub-mobile/commit/c3e9148cbc820705af1bfdb6ae46925f4d514ed4))

## [2.2.11](https://github.com/markbang/cohub-mobile/compare/v2.2.10...v2.2.11) (2026-09-15)


### Fixes

* **chat:** keep focus scrolling off the LegendList timeline ([1f64d7f](https://github.com/markbang/cohub-mobile/commit/1f64d7f36ba52ae8ab666e8cb1d641c9c711d17e))
* **chat:** keep the tail through bursts and settle the send fly-in ([2e9af1d](https://github.com/markbang/cohub-mobile/commit/2e9af1db5e5809e78b12ae74481738c73c202eb3))
* **chat:** let a code block keep the drag it starts ([e55191c](https://github.com/markbang/cohub-mobile/commit/e55191c2ad9017c1976537f09935c66968fe5249))
* **chat:** let LegendList slide the tail while a bubble grows ([cfa755c](https://github.com/markbang/cohub-mobile/commit/cfa755c5c8054d3dee6a1fc12197c0694446d401))
* **chat:** pace the native streaming text ([7434f2b](https://github.com/markbang/cohub-mobile/commit/7434f2bb73897afdf962c29fa11b74d7f853d33d))
* **chat:** repair attachment upload and native markdown theming ([b62322b](https://github.com/markbang/cohub-mobile/commit/b62322b4a7f02178c27012fe7331d8184a941e01))
* **chat:** stop blocking the panel swipe over messages ([73a5c1b](https://github.com/markbang/cohub-mobile/commit/73a5c1bd02bbe0549d24ce45288899fd10d311da))
* **mobile:** forward external row state to LegendList via extraData ([d5565b7](https://github.com/markbang/cohub-mobile/commit/d5565b7230947aa20077eff91f544d5cb464deaa))


### Performance

* **chat:** de-invert the timeline onto LegendList ([db85278](https://github.com/markbang/cohub-mobile/commit/db852780b62971ff6dc4aa70174ac5c96092dc74))
* **chat:** stream message text through the native Markdown renderer ([4bf01d3](https://github.com/markbang/cohub-mobile/commit/4bf01d370f58e17f81fb37bbe412158d84ecac1b))

## [2.2.10](https://github.com/markbang/cohub-mobile/compare/v2.2.9...v2.2.10) (2026-09-14)


### Features

* **about:** export the diagnostic log locally ([8038431](https://github.com/markbang/cohub-mobile/commit/8038431a4fc57dfe25ee09db85587dd1f8c65075))
* **about:** save the diagnostic log to a folder ([fdb1ac9](https://github.com/markbang/cohub-mobile/commit/fdb1ac918987bf113a30802dc0941753fa2fb752))
* **chat:** incremental Shiki tokenizer for streaming code ([315e447](https://github.com/markbang/cohub-mobile/commit/315e447ac1c684989dca6c58f74b9943c9d38298))
* **chat:** render completed message text with native Markdown ([1e37dd4](https://github.com/markbang/cohub-mobile/commit/1e37dd480313e6725ed63f8443543b7cb651c183))
* sync foreground data automatically ([70a926b](https://github.com/markbang/cohub-mobile/commit/70a926b70e94fe17e9eab9619793779c979e29dc))
* **ui:** add edge-to-edge gradient chrome ([b537084](https://github.com/markbang/cohub-mobile/commit/b5370845a1a386ea2fb2af97fef16d6f828dd174))


### Fixes

* **chat:** reveal streamed text in finer commits ([9d48676](https://github.com/markbang/cohub-mobile/commit/9d486767ae1f7cf1d0a65b2c7a151e97b1719428))
* **tabs:** show refresh indicators only on pull ([39baa2b](https://github.com/markbang/cohub-mobile/commit/39baa2be6ab3d1b053527b1992e88b05e6e8fb74))


### Performance

* **chat:** bound chat-open code work ([309d7be](https://github.com/markbang/cohub-mobile/commit/309d7be42512b9491785c1ebe5a599e130ad7d2b))
* **chat:** cut running-chat entry cost ([1fac4b5](https://github.com/markbang/cohub-mobile/commit/1fac4b59caf3e78a2bc33bffe91c8bb270632406))
* **chat:** pace the streaming tail as plain text ([2d06998](https://github.com/markbang/cohub-mobile/commit/2d06998eb99b5f632490e69002a4b07d92d43cb2))
* **chat:** stabilize message list renders ([c544ec8](https://github.com/markbang/cohub-mobile/commit/c544ec8da98879fb777f9da198569ff881d0cf1f))
* **chat:** trim the chat-open critical path ([2784d5e](https://github.com/markbang/cohub-mobile/commit/2784d5ec656337b9a7b7207434a9f8112f812edc))
* **tabs:** migrate Chats and Spaces lists to LegendList ([0bd4070](https://github.com/markbang/cohub-mobile/commit/0bd407038cd915ab4d8239a7bf6a54169c7cb741))


### Documentation

* **ota:** assess update experience and delivery capabilities ([e1bf841](https://github.com/markbang/cohub-mobile/commit/e1bf841edc625ad6bd1689e1181804a462412480))

## [2.2.9](https://github.com/markbang/cohub-mobile/compare/v2.2.8...v2.2.9) (2026-09-14)


### Fixes

* **android:** disable predictive back gesture ([eb92b75](https://github.com/markbang/cohub-mobile/commit/eb92b75ead7592d110130e2fb18195239bfd0c69))

## [2.2.8](https://github.com/markbang/cohub-mobile/compare/v2.2.7...v2.2.8) (2026-09-14)


### Fixes

* **android:** avoid fragment attach on cancelled back swipe ([b0165e0](https://github.com/markbang/cohub-mobile/commit/b0165e020c516858122d18bfcf2a34da2a9925ac))
* **android:** guard predictive back during screen transitions ([ce3cfa1](https://github.com/markbang/cohub-mobile/commit/ce3cfa16fafd096b8fd89dab2d9928419bc38baf))
* **space:** show collaborator names and prompt sandbox restart ([95195ef](https://github.com/markbang/cohub-mobile/commit/95195efe75f16abe1ca92f84d1d94633cc554e83))

## [2.2.7](https://github.com/markbang/cohub-mobile/compare/v2.2.6...v2.2.7) (2026-09-14)


### Fixes

* **android:** narrow predictive back stack state ([4893e82](https://github.com/markbang/cohub-mobile/commit/4893e82d2d88604eb0e6ffffee128f3aa2325164))

## [2.2.6](https://github.com/markbang/cohub-mobile/compare/v2.2.5...v2.2.6) (2026-09-14)


### Fixes

* **android:** preserve previous screen during back gesture ([a56c452](https://github.com/markbang/cohub-mobile/commit/a56c452f119a01844e7456ef012238484c19d45c))

## [2.2.5](https://github.com/markbang/cohub-mobile/compare/v2.2.4...v2.2.5) (2026-09-14)


### Fixes

* **android:** use supported predictive back callback ([a94e471](https://github.com/markbang/cohub-mobile/commit/a94e471224552fc73b70808d745ec514d650433c))

## [2.2.4](https://github.com/markbang/cohub-mobile/compare/v2.2.3...v2.2.4) (2026-09-14)


### Features

* add space collaborators and invitations ([2fefc7d](https://github.com/markbang/cohub-mobile/commit/2fefc7de1ca8e563860c2b927676c30559e81adf))
* align mobile space and billing workflows ([9020889](https://github.com/markbang/cohub-mobile/commit/90208897d287e08c40c6bb858b94a4124c022971))
* **android:** add predictive back animation ([2c63044](https://github.com/markbang/cohub-mobile/commit/2c630444dc26507375d6acc3cbc7a59fdac2185e))
* polish space controls and task pagination ([3fd8a0b](https://github.com/markbang/cohub-mobile/commit/3fd8a0bdc6a7d41814b5569d6dcb302d6fa6a58b))


### Fixes

* **chat:** avoid replaying send transition on reconcile ([c33fa80](https://github.com/markbang/cohub-mobile/commit/c33fa8053f63db34816a90cbb9682f724334e0bf))
* **chat:** coordinate keyboard dismissal with send ([f929d6c](https://github.com/markbang/cohub-mobile/commit/f929d6c5ed0a28c006180a352cfe524cf64416ea))
* **chat:** keep keyboard focused while sending ([042097f](https://github.com/markbang/cohub-mobile/commit/042097f6e4886fd1fca2805fb3b8cbe8953cf0e4))
* **chat:** keep send bubble footer geometry stable ([34d2cd5](https://github.com/markbang/cohub-mobile/commit/34d2cd51ad2c237655a643835dbdf4cce8e2b6ee))
* **chat:** keep send transition geometry live ([539666e](https://github.com/markbang/cohub-mobile/commit/539666e3df56c8a655eb26c2ae2a9ab19ecf8c7d))
* **chat:** pause tail scrolling during send transition ([a38f3ac](https://github.com/markbang/cohub-mobile/commit/a38f3ac8a09547ef4f8d0b768e17551990482c9e))
* **diagnostics:** capture complete chat send timeline ([7d3c8a7](https://github.com/markbang/cohub-mobile/commit/7d3c8a78400d4172203e61bceb178530c599e6a8))
* keep space workflow checks compatible ([d67738f](https://github.com/markbang/cohub-mobile/commit/d67738f7b7622a5579132ffbb42717a59d059194))

## [2.2.3](https://github.com/markbang/cohub-mobile/compare/v2.2.2...v2.2.3) (2026-09-13)


### Features

* **chat:** animate sent messages from composer ([bdf66fe](https://github.com/markbang/cohub-mobile/commit/bdf66fe7edaa67fdc9e1d71e6fbc80b385cbd768))
* **diagnostics:** add SQLite feedback collection ([0015fee](https://github.com/markbang/cohub-mobile/commit/0015fee5b194e34cdb251b34c0da0d7aff24a162))


### Fixes

* **chat:** animate the optimistic bubble in place ([4685b86](https://github.com/markbang/cohub-mobile/commit/4685b865d8c05393a99f94db55ae0399938bbc68))
* **chat:** animate the rendered optimistic bubble ([fd6ad98](https://github.com/markbang/cohub-mobile/commit/fd6ad98aa8371835aeff104278db5fa4647f28aa))
* **chat:** hand off send bubble to optimistic row ([85f421f](https://github.com/markbang/cohub-mobile/commit/85f421ffb6146248e7051ace1d8ec3fb7b8232d8))
* **chat:** measure send transition after bubble layout ([d52b1f8](https://github.com/markbang/cohub-mobile/commit/d52b1f84eabf841d697f9e5176e84322aa8b4480))
* **chat:** preserve send transition across reconciliation ([a8b497e](https://github.com/markbang/cohub-mobile/commit/a8b497e65f81db72d1b7502ac0609e553870092d))
* **chat:** reshape sent bubble transition ([1f56948](https://github.com/markbang/cohub-mobile/commit/1f569489e40faa86dd46fc73efbec315a781bb80))
* **chat:** size send bubble to message content ([3024990](https://github.com/markbang/cohub-mobile/commit/3024990ab359b1fbc817b94882e5b1addde38450))
* **chat:** stabilize runtime status bubble layout ([8af1fbf](https://github.com/markbang/cohub-mobile/commit/8af1fbf7c2303ff5100fddae9399c41d5cc9b4bc))

## [2.2.2](https://github.com/markbang/cohub-mobile/compare/v2.2.1...v2.2.2) (2026-09-13)


### Fixes

* **chat:** remove message long press and image flash ([498867e](https://github.com/markbang/cohub-mobile/commit/498867e4036f624175d8bdc361011f23eb2ae0c8))
* **chat:** settle optimistic message state ([2e5d6bf](https://github.com/markbang/cohub-mobile/commit/2e5d6bf8100557f46e3407b1a0a8b840f324fb7f))
* **image-viewer:** restore stable Android rendering ([4af642f](https://github.com/markbang/cohub-mobile/commit/4af642f3879a81fc9b3823d32c6ddef286b19050))
* **navigation:** disable crashing experimental stack ([6348cf1](https://github.com/markbang/cohub-mobile/commit/6348cf1214cd2970596cbbdb3b68240ac3cd0ea3))

## [2.2.1](https://github.com/markbang/cohub-mobile/compare/v2.2.0...v2.2.1) (2026-09-13)


### Features

* **activity:** add token heatmap, task results, and recent work ([92baf5f](https://github.com/markbang/cohub-mobile/commit/92baf5fc8ad6ca305ce6c459496883df89ee4826))
* **mobile:** unify bubble layout and update release automation ([79ac9d2](https://github.com/markbang/cohub-mobile/commit/79ac9d2d5d797867ff5b132ee25b63a2692e123a))
* **native:** add platform navigation and browser preferences ([d7dc3f4](https://github.com/markbang/cohub-mobile/commit/d7dc3f412306cbf789162952bed216709d861af6))
* **settings:** redesign settings navigation and channel management ([f402520](https://github.com/markbang/cohub-mobile/commit/f402520a9bbceac80d2b73916e5e3b22e3660dff))
* **ui:** unify app navigation and anchored action menus ([15a00a6](https://github.com/markbang/cohub-mobile/commit/15a00a67ca610b6c0806e2df2cbe7fe2a76a046a))


### Fixes

* **chat:** keep streaming timestamps out of line measurement ([2b6438c](https://github.com/markbang/cohub-mobile/commit/2b6438cc2e61ec16561a579830dbbf7c428bf4f6))
* **chat:** prevent Android text focus from jumping the timeline ([47d084d](https://github.com/markbang/cohub-mobile/commit/47d084d6d26a96cf84db1c2b392e7304289cdd71))
* **chat:** render nested markdown links and media previews ([1d0615c](https://github.com/markbang/cohub-mobile/commit/1d0615c369af19f313652d57f9c3a99ef1c846d5))
* **ui:** restore text filters and remove redundant status copy ([1daa6a9](https://github.com/markbang/cohub-mobile/commit/1daa6a940184baddc513c69b259b4eaa9d9ae396))


### Refactoring

* **activity:** remove recent works and generations sections ([ce28181](https://github.com/markbang/cohub-mobile/commit/ce28181730f08ea78bd49b0ede12b2b76d7cd73c))

## [2.2.0](https://github.com/markbang/cohub-mobile/compare/v2.1.0...v2.2.0) (2026-09-11)


### Features

* **chat:** add configurable recent filters and fix loading and bubble layout ([761fb2b](https://github.com/markbang/cohub-mobile/commit/761fb2b9467a1ebc1365b94519e87ce6286ff5d7))
* **debug:** add chat scroll diagnostics and turn tracing ([392a9ae](https://github.com/markbang/cohub-mobile/commit/392a9ae139c9662c55015141a67242e2f4d2d9a6))


### Fixes

* **chat:** preserve final reply ordering and reduce cache overhead ([c8b98b7](https://github.com/markbang/cohub-mobile/commit/c8b98b71a975bb17e4b0525655e98605b0435224))
* **deps:** align Expo SDK 57 patch versions ([09f10f7](https://github.com/markbang/cohub-mobile/commit/09f10f790124917db6b4dccffc84fe58960d3778))
* **deps:** consolidate stable SDK 57 updates for native release ([8b4763f](https://github.com/markbang/cohub-mobile/commit/8b4763ff6e7a4ec716208a8b4d243a2559794bec))
* **mobile:** align space filters and session lifecycle ([c724ed2](https://github.com/markbang/cohub-mobile/commit/c724ed2162b39bfeb64a2398ea32a33eb9e95e0c))

## [2.1.0](https://github.com/markbang/cohub-mobile/compare/v2.0.0...v2.1.0) (2026-09-10)


### Features

* **cache:** add a retention setting and narrow cache writes ([9e27d1e](https://github.com/markbang/cohub-mobile/commit/9e27d1e409961b60712e578e887b72aeb0a561c2))
* **chat:** drive the Chats/Files panels with a native push pager ([64f13db](https://github.com/markbang/cohub-mobile/commit/64f13dbb9f728047e2c76b9296b38d42a43ac6f2))
* **chat:** improve composer expansion and compact native menus ([55d7203](https://github.com/markbang/cohub-mobile/commit/55d720336663526f62293645bb197dc7c73abe36))
* **chat:** render compacted context turns ([9faf376](https://github.com/markbang/cohub-mobile/commit/9faf37634807efd1f029c76e3adbb3b21a29ba7f))
* **chat:** resolve Cohub mentions, files, and external links in messages ([6068fe7](https://github.com/markbang/cohub-mobile/commit/6068fe7fd59d9ba3cf81db91530f2de0ed4aef32))
* **debug:** add a synthetic usage control and mark bubble areas ([c54ba1c](https://github.com/markbang/cohub-mobile/commit/c54ba1c7881c2f62cc83f5a197a19527d84e2b54))
* **debug:** add bubble stress, OTA, cache, and composer inspectors ([7a9788d](https://github.com/markbang/cohub-mobile/commit/7a9788dd7c16f8a31041641335ae69fce6b49730))
* **debug:** inspect chat message usage and bubble footers ([f42dc80](https://github.com/markbang/cohub-mobile/commit/f42dc80cb3d917d79a77e92706125e67eb377b69))
* **debug:** show message shape and render guards in the usage inspector ([e6efd04](https://github.com/markbang/cohub-mobile/commit/e6efd04056db36caa2db9c2bb8d3fa0d5d4b8ed4))
* **debug:** turbo-charge streaming stress and add runtime inspectors ([661b4ca](https://github.com/markbang/cohub-mobile/commit/661b4ca8bc68ab94e887086cf7858ebd19733786))
* **i18n:** add Simplified Chinese support ([58b62f6](https://github.com/markbang/cohub-mobile/commit/58b62f63a1569fde5a1c827bab07aba53d4cce49))
* **mobile:** improve native navigation and composer ([e8c8ee4](https://github.com/markbang/cohub-mobile/commit/e8c8ee42ab5524a8b13190e6ac2e4a1c6436fbef))
* **space:** load Space Chats from the API and harden detail loading ([d6e85d2](https://github.com/markbang/cohub-mobile/commit/d6e85d2f4d06b24bb7d3c0b354b3c0cef87073cd))
* **ui:** add clock and archive icons ([b00de37](https://github.com/markbang/cohub-mobile/commit/b00de37e218421f985ecd4caba58d46758dd1390))
* **ui:** add expandable capsule search bar ([f1a46c7](https://github.com/markbang/cohub-mobile/commit/f1a46c777d1fcda12fe26fada0e3502a6bd7be19))
* **ui:** add toast system and migrate chat error notices ([f5ce40e](https://github.com/markbang/cohub-mobile/commit/f5ce40e0021f643e87bdcc7ebd44817cd1a3ce9d))
* **ui:** adopt platform-native motion and refine chat presentation ([241b2dd](https://github.com/markbang/cohub-mobile/commit/241b2ddfc8eccedb375fb6fbee9bec26644cab28))
* **ui:** polish chat bubbles, follow-up queue, and settings ([7b80f74](https://github.com/markbang/cohub-mobile/commit/7b80f7444a522014b2c367cd0ca009adcc349c4f))


### Fixes

* **android:** allow touch events through toolbar container ([d7c1866](https://github.com/markbang/cohub-mobile/commit/d7c186614d6a4da65a03de1a40d6de40be5db454))
* **android:** eliminate gap between composer and keyboard ([f85f341](https://github.com/markbang/cohub-mobile/commit/f85f3414f852bc19c58bb348debffbb6b0271ba4))
* **android:** use padding behavior with offset for keyboard avoidance ([a03d23e](https://github.com/markbang/cohub-mobile/commit/a03d23e15912dcfe421a4a9ec287827442ab4d6d))
* **cache:** persist realtime chat updates ([4427217](https://github.com/markbang/cohub-mobile/commit/44272178943fb56c33a83b952ebbc455ccbdfb62))
* **chat:** arbitrate panel swipe and text selection with the JS responder ([c8bc2a3](https://github.com/markbang/cohub-mobile/commit/c8bc2a35450026a9881205b48ad07f4e5931858a))
* **chat:** give the token footer a definite width and an explicit fallback ([134eedf](https://github.com/markbang/cohub-mobile/commit/134eedf7f3c51c543a555fc58d842cac00ac89c3))
* **chat:** keep token footer arrows out of i18n ([3bea673](https://github.com/markbang/cohub-mobile/commit/3bea673cc62b87c2f7cbcfad51f3657ed99eef22))
* **chat:** make text selection opt-in so the panel swipe keeps working ([8b6ba13](https://github.com/markbang/cohub-mobile/commit/8b6ba133629da44a66e4d3f405b4c77523bd5339))
* **chat:** polish composer and message interactions ([b38c27b](https://github.com/markbang/cohub-mobile/commit/b38c27bcd39dae4cd2b29420f9a88e51f9cbc661))
* **chat:** refine sharing and message presentation ([b9fec28](https://github.com/markbang/cohub-mobile/commit/b9fec2837ac318cd490f538182ebdb9bfdebbfd3))
* **chat:** render the token footer as one text run ([03fa230](https://github.com/markbang/cohub-mobile/commit/03fa2309025f82c6783d25bd50bac2363c78f121))
* **chat:** restore content-sized user message bubbles ([a76446b](https://github.com/markbang/cohub-mobile/commit/a76446b46640050509255dab19e2340b5d55041d))
* **chat:** restore fork actions for completed turns ([370413c](https://github.com/markbang/cohub-mobile/commit/370413cde899ca45d8877df6f3ebae5ba4f12a89))
* **mobile:** align attachment classification and model status feedback ([b9ccf0a](https://github.com/markbang/cohub-mobile/commit/b9ccf0ad587e305a54bc823dbad1a99335f11b95))
* **navigation:** restore Android back handling and add Profile back button ([463e7ca](https://github.com/markbang/cohub-mobile/commit/463e7ca39befefb6b63ab9367e41cacb12c4f917))
* **ota:** keep the runtime fingerprint stable for JS-only releases ([db7ee09](https://github.com/markbang/cohub-mobile/commit/db7ee0908e371f8df2765f525fc8bc0530f4b04a))
* **release:** locate nested Android APKs in the release artifact ([a0791b0](https://github.com/markbang/cohub-mobile/commit/a0791b059ffdf75d1136587336f2f5519498c228))
* **ui:** keep expanded search bar inside screen bounds ([95bb0d1](https://github.com/markbang/cohub-mobile/commit/95bb0d16e7fa49e71bbd82ce38153fccb36aefc1))
* **ui:** keep gallery thumbnails and avatars visible inside links ([a86715a](https://github.com/markbang/cohub-mobile/commit/a86715a30847efba86d1d6a985e571d122b57c4c))
* **ui:** keep short user bubble timestamps inline and fix Android keyboard inset ([08027ee](https://github.com/markbang/cohub-mobile/commit/08027eea9ef7cbea0d3a44161784df52f3f3479b))
* **ui:** use padding keyboard avoidance with an Android top offset ([f241821](https://github.com/markbang/cohub-mobile/commit/f241821cd40bbb4b18acdcea5e3799fbda2598b9))
* **uploads:** align signed content types with native file bodies ([19bebaa](https://github.com/markbang/cohub-mobile/commit/19bebaa4569d9f8a6ac4ec221a105cdd6b7e9450))


### Performance

* **ui:** optimize expandable search bar animations ([8230008](https://github.com/markbang/cohub-mobile/commit/82300083fa6b6c1d05b4e65fc30a8ab8627cf60a))

## [2.0.0](https://github.com/markbang/cohub-mobile/compare/v1.9.0...v2.0.0) (2026-09-09)


### ⚠ BREAKING CHANGES

* **ui:** Web platform removed. This app now targets iOS and Android only.

### Features

* **ui:** migrate to NativeTabs and remove web support ([f03a0dc](https://github.com/markbang/cohub-mobile/commit/f03a0dcaba3927262a31effa3320d094513c8540))


### Fixes

* **ota:** report fingerprint mismatch as an expected skip ([1dc4460](https://github.com/markbang/cohub-mobile/commit/1dc44607c1c98207c84b2faf21138156d90987bd))


### CI

* drop the removed web bundle job ([0342303](https://github.com/markbang/cohub-mobile/commit/03423035180b54e38c5526c1593e6cbc1552d46d))

## [1.9.0](https://github.com/markbang/cohub-mobile/compare/v1.8.2...v1.9.0) (2026-09-09)


### Features

* add swipeable message image gallery ([d47cbd4](https://github.com/markbang/cohub-mobile/commit/d47cbd4ffa56f2b4d20df0094f9cd8a957a474c7))
* **android:** prompt only when a new native build is available ([b23f3b0](https://github.com/markbang/cohub-mobile/commit/b23f3b03adb32f36cd5c4e10074f29e53e0ea6bb))
* **chat:** message actions, selectable text, image gallery, and streaming markdown ([0d17ce4](https://github.com/markbang/cohub-mobile/commit/0d17ce413a9e5c3524a92aa9d076065198fa7099))
* **chat:** pace streamed text by grapheme ([632c3a4](https://github.com/markbang/cohub-mobile/commit/632c3a4200eebe7d00cff2fc0986d11fe3aace39))


### Fixes

* constrain mobile message bubble layout ([c370624](https://github.com/markbang/cohub-mobile/commit/c37062498c42e455582acd0853694cf44d8e6e48))
* polish chat rendering and model search ([d3068e8](https://github.com/markbang/cohub-mobile/commit/d3068e8b2e0a77420864c9533575ec79d66487ac))
* stabilize assistant bubble width on mobile ([a17287c](https://github.com/markbang/cohub-mobile/commit/a17287ccf60cf64bb095062d5cfeaaaccf43096b))
* **ui:** use the generic mark for GPT-5.6 and newer ([d66fc1e](https://github.com/markbang/cohub-mobile/commit/d66fc1e65713981ce743e2d64fd31ff6b0fd4fb9))

## [1.8.2](https://github.com/markbang/cohub-mobile/compare/v1.8.1...v1.8.2) (2026-09-09)


### Fixes

* **ios:** declare export compliance in Info.plist ([a7f1f61](https://github.com/markbang/cohub-mobile/commit/a7f1f612a2e5135e2b713478aeb79bc1ec9c4f35))

## [1.8.1](https://github.com/markbang/cohub-mobile/compare/v1.8.0...v1.8.1) (2026-09-09)


### Fixes

* **ota:** keep the runtime stable across release version bumps ([9932eb5](https://github.com/markbang/cohub-mobile/commit/9932eb5f1d7032100324e256ec77980706b12b15))

## [1.8.0](https://github.com/markbang/cohub-mobile/compare/v1.7.0...v1.8.0) (2026-09-09)


### Features

* **app:** add a hidden Debug screen for render acceptance ([3d0b589](https://github.com/markbang/cohub-mobile/commit/3d0b589b0b02951b39d2d543cf3002752292cc40))
* **app:** add an app-wide text size setting ([2671949](https://github.com/markbang/cohub-mobile/commit/2671949d0027299ee59007fa8fd51e009a723e93))
* **app:** highlight code with shiki and edit workspace files ([bbce6de](https://github.com/markbang/cohub-mobile/commit/bbce6de36ded9ad1103ea3e99b7b850c5b46a2c3))
* **chat:** steer or cancel queued follow-ups ([8790104](https://github.com/markbang/cohub-mobile/commit/87901045b5b1fb7c6c1dddf8b8fe151e1c3f99f4))
* **ota:** publish production iOS updates on main pushes ([6780ade](https://github.com/markbang/cohub-mobile/commit/6780ade12891d88142a427dfc7cfb3cbb429ea1f))
* **ota:** publish production updates on main automatically ([#56](https://github.com/markbang/cohub-mobile/issues/56)) ([deb23cc](https://github.com/markbang/cohub-mobile/commit/deb23cce804d4bbd20a93e5ddd285b0c548922ae))
* **ui:** move profile out of tabs and add a floating tab bar ([fdc8633](https://github.com/markbang/cohub-mobile/commit/fdc8633c760eeb5d51273cf29c2d76746d3d413c))


### Fixes

* **app:** stop flagging recoverable realtime errors as outages ([2491151](https://github.com/markbang/cohub-mobile/commit/2491151a56dc2c44df113ee858ad825dd59b9f5f))
* **chat:** drop the blank gap under expanded tool bodies ([b90f1c8](https://github.com/markbang/cohub-mobile/commit/b90f1c82e2f416d53b9fb3f47a0f88f626071f7a))
* **chat:** keep new messages on screen and size bubbles correctly ([050aeca](https://github.com/markbang/cohub-mobile/commit/050aeca43dee2fa576fd20e6c91a7c95efd1d952))
* **chat:** keep panel swipe from selecting message text ([7cb2ffb](https://github.com/markbang/cohub-mobile/commit/7cb2ffb5e48a8a704cac16bf00600cabb41dc0b4))
* **chat:** keep send preview aligned with the final turn ([b51752b](https://github.com/markbang/cohub-mobile/commit/b51752b5c1d27faa52d5c82518c96109e056c3c4))
* **chat:** keep streaming bubbles from re-rendering and growing ([0b86b72](https://github.com/markbang/cohub-mobile/commit/0b86b72694072a1f9354f1c2892b21409cee6f59))
* **chat:** keep turn markers and working state after send ([53aa13c](https://github.com/markbang/cohub-mobile/commit/53aa13c4424aad1b973dfaecae115ea37d29f02f))
* **chat:** list existing labels so a session can be assigned ([7f3ca3b](https://github.com/markbang/cohub-mobile/commit/7f3ca3b09cbc8c0f4d26d03029f372e36e6f4efd))
* **chat:** open at the latest turn and hide update prompts ([a722a9e](https://github.com/markbang/cohub-mobile/commit/a722a9e24fceebec29674dccfbde72638343646b))
* **chat:** reconcile finished turns and use a context menu ([89193ca](https://github.com/markbang/cohub-mobile/commit/89193ca8a8ba13766459c3afd1114ad14fe9bed9))
* **chat:** recover live streams and turns after reconnect ([b076c70](https://github.com/markbang/cohub-mobile/commit/b076c7077a90aa5b5d64d470b343ac24e124bd18))
* **chat:** render from the latest turn and hide sync status ([bebaa35](https://github.com/markbang/cohub-mobile/commit/bebaa35d530cf5bc1ddce6d67a9a64b6393c3447))
* **chat:** render streamed markdown incrementally per block ([714c8e7](https://github.com/markbang/cohub-mobile/commit/714c8e7f12a772e27bd485d2d74fd7f67abac708))
* **chats:** classify mobile sessions as Web App ([75ed57f](https://github.com/markbang/cohub-mobile/commit/75ed57f34118bd2dd01e6de1b00dce8f3c40eee0))
* **chats:** derive running state from the latest turn ([567dd62](https://github.com/markbang/cohub-mobile/commit/567dd62092c0b76d186ad903529babbe9f9fb032))
* **chat:** separate source filters from labels ([e708cf3](https://github.com/markbang/cohub-mobile/commit/e708cf332e4affb586dbfa977b34b7c1c92bd13d))
* **chat:** show existing labels in the assignment sheet ([9391aca](https://github.com/markbang/cohub-mobile/commit/9391aca979b6b8e7528a6d628966611dcee06f41))
* **chats:** only poll turn status for recently updated sessions ([a5a692e](https://github.com/markbang/cohub-mobile/commit/a5a692ed26f02f696a57ab6a0d69d8ec2958c1e5))
* **chat:** use a compact message action sheet on long-press ([9a9d2c4](https://github.com/markbang/cohub-mobile/commit/9a9d2c430838665f062599acc6cf161d5725c859))
* **chat:** wrap code blocks instead of horizontal scrolling ([a01af9e](https://github.com/markbang/cohub-mobile/commit/a01af9e32f4be90dc906bec61c1d887534130b6b))
* enable iOS-only releases and complete TestFlight processing ([#51](https://github.com/markbang/cohub-mobile/issues/51)) ([0928fae](https://github.com/markbang/cohub-mobile/commit/0928faeea2ec26dae8a971abbd81a65dc0a28c7a))
* **ota:** index updates with the APK-embedded runtime ([#55](https://github.com/markbang/cohub-mobile/issues/55)) ([db422f0](https://github.com/markbang/cohub-mobile/commit/db422f0e55823c44033c0f1d9d1e244c8b7f8d8d))
* **ota:** publish updates under the installed APK fingerprint ([#54](https://github.com/markbang/cohub-mobile/issues/54)) ([8e1c8af](https://github.com/markbang/cohub-mobile/commit/8e1c8af1343755cb794413ba14a1cfa7155da5e5))
* **ui:** leave room for the footer when capping sheet bodies ([f1da355](https://github.com/markbang/cohub-mobile/commit/f1da3557120e100a9df0ec579a461e1ec7f3f5b4))
* **ui:** let the chat panel label row scroll horizontally ([140b748](https://github.com/markbang/cohub-mobile/commit/140b7482e21736e07d9e31199dbf32ab9812f067))
* **ui:** make the chat panel label row scroll reliably ([42790da](https://github.com/markbang/cohub-mobile/commit/42790da94e2305c1b0343ba2047f0b7c44cab0ee))
* **ui:** preserve PressableScale flex for pinned space rows ([#52](https://github.com/markbang/cohub-mobile/issues/52)) ([c4aa5d8](https://github.com/markbang/cohub-mobile/commit/c4aa5d8afdbcd0c81055386899a176c6fba00449))


### CI

* keep Expo 57.0.20 so production OTA matches the installed APK ([347f1db](https://github.com/markbang/cohub-mobile/commit/347f1db7ee8902f3d0e17ad2295ef13269537735))

## [1.7.0](https://github.com/markbang/cohub-mobile/compare/v1.6.0...v1.7.0) (2026-09-08)


### Features

* **android:** add in-app APK updates and signed OTA ([#50](https://github.com/markbang/cohub-mobile/issues/50)) ([3484e17](https://github.com/markbang/cohub-mobile/commit/3484e17d52d211c01e54001710f713d779898bfc))
* **chat:** use messenger-style bubbles for tools and replies ([#48](https://github.com/markbang/cohub-mobile/issues/48)) ([da2633f](https://github.com/markbang/cohub-mobile/commit/da2633f648036604f7d6eefc46d0cacf29c4a7d1))
* **mobile:** add native-feeling press feedback and motion tokens ([50f889e](https://github.com/markbang/cohub-mobile/commit/50f889e957c52ba838cc545dff98a2a0fdec6f87))
* **mobile:** adopt official logo and remove ripple feedback ([449d225](https://github.com/markbang/cohub-mobile/commit/449d225922a26a89940ef993e40d2618b5d061c8))
* **mobile:** organize chats by labels instead of pin ([5fa5437](https://github.com/markbang/cohub-mobile/commit/5fa5437d927e5940d8144ba68284de78c68c5617))
* **ui:** refine native-inspired chat surfaces ([cf765f3](https://github.com/markbang/cohub-mobile/commit/cf765f35e27543d5e55cc2ab4431792ef3e1763c))


### Fixes

* **chat:** satisfy check for turn details and workflow imports ([#49](https://github.com/markbang/cohub-mobile/issues/49)) ([f9f0c8a](https://github.com/markbang/cohub-mobile/commit/f9f0c8aea68760267817013c81439552b8489c82))

## [1.6.0](https://github.com/markbang/cohub-mobile/compare/v1.5.0...v1.6.0) (2026-09-07)


### Features

* **mobile:** add brand and file type icons ([f0a9c01](https://github.com/markbang/cohub-mobile/commit/f0a9c01d07e677475a44da3b9182ca6c0e17f312))
* **mobile:** align workspace UI with autonomous agent workflow ([f61712b](https://github.com/markbang/cohub-mobile/commit/f61712b89e2de9b51cda51444493e5c90e7add98))
* **mobile:** improve chat previews and markdown rendering ([4ce4d17](https://github.com/markbang/cohub-mobile/commit/4ce4d176d68218e579982b9293b47be921990cc8))


### Fixes

* **deps:** override decode-uri-component to patched 0.5.0 ([e972a46](https://github.com/markbang/cohub-mobile/commit/e972a469196299eaee50cc1603052a13e757fffe))
* **mobile:** close remaining review gaps ([c696c04](https://github.com/markbang/cohub-mobile/commit/c696c04185fc5afa5bd1b5d5123212f7aa530db4))
* **mobile:** guard preview route in production ([e9a2bac](https://github.com/markbang/cohub-mobile/commit/e9a2bacc33af90e07418d92a6715eaa11ba2c265))
* **mobile:** isolate preview route and list numbering ([105ede1](https://github.com/markbang/cohub-mobile/commit/105ede1a618f20e19b688cacd7ebee9b7ea477a7))
* **mobile:** keep scrollable sheets bounded ([61263c6](https://github.com/markbang/cohub-mobile/commit/61263c620f0e4a114181e87e620804e17dda5dc6))
* **mobile:** make press feedback feel native ([1a554d2](https://github.com/markbang/cohub-mobile/commit/1a554d2752948451ba579863a976e2b3b9bd5dbd))
* **mobile:** normalize markdown line endings ([d6dd567](https://github.com/markbang/cohub-mobile/commit/d6dd567113557ca7199d8fb3954851fc461dadf5))
* **mobile:** resolve review feedback ([bfd8f1a](https://github.com/markbang/cohub-mobile/commit/bfd8f1ab17196f7c0c648fab4e027b38dcf5935c))
* **mobile:** restore press feedback for active controls ([7677f0d](https://github.com/markbang/cohub-mobile/commit/7677f0dbed0cc28c42ce4949b210aa9abae80576))


### CI

* bump github/codeql-action from 3 to 4 ([#46](https://github.com/markbang/cohub-mobile/issues/46)) ([0951c99](https://github.com/markbang/cohub-mobile/commit/0951c99d411a7981f0fef62966dc59d27c40ca70))

## [1.5.0](https://github.com/markbang/cohub-mobile/compare/v1.4.1...v1.5.0) (2026-09-03)


### Features

* **mobile:** complete native settings, navigation, and updates ([#39](https://github.com/markbang/cohub-mobile/issues/39)) ([5e42f4d](https://github.com/markbang/cohub-mobile/commit/5e42f4daffdfbe6616a5d3fe144f861e561981c9))

## [1.4.1](https://github.com/markbang/cohub-mobile/compare/v1.4.0...v1.4.1) (2026-09-02)


### Fixes

* **mobile:** complete chat streaming and search parity ([#38](https://github.com/markbang/cohub-mobile/issues/38)) ([fb9d7df](https://github.com/markbang/cohub-mobile/commit/fb9d7df65467d9519239ef4733c2d4f288f46308))
* **mobile:** restore native panel swipe gestures ([#36](https://github.com/markbang/cohub-mobile/issues/36)) ([5dfd048](https://github.com/markbang/cohub-mobile/commit/5dfd048b18ba19cf5f6298d4febedaf59611092a))

## [1.4.0](https://github.com/markbang/cohub-mobile/compare/v1.3.1...v1.4.0) (2026-09-01)


### Features

* **mobile:** complete web parity workflow ([e3aae59](https://github.com/markbang/cohub-mobile/commit/e3aae590946daa092e1e072b18b65550726da263))

## [1.3.1](https://github.com/markbang/cohub-mobile/compare/v1.3.0...v1.3.1) (2026-08-31)


### Fixes

* **mobile:** avoid Expo Go notification crash ([#32](https://github.com/markbang/cohub-mobile/issues/32)) ([e064fe6](https://github.com/markbang/cohub-mobile/commit/e064fe6eb99b744b7998f6096fadb6e26aee3c26))

## [1.3.0](https://github.com/markbang/cohub-mobile/compare/v1.2.1...v1.3.0) (2026-08-31)


### Features

* **mobile:** align Chat workflow with Web ([#30](https://github.com/markbang/cohub-mobile/issues/30)) ([cf9bbae](https://github.com/markbang/cohub-mobile/commit/cf9bbae8c315a966749e6b6af3b1e3f4f7f09e49))


### CI

* bump actions/checkout from 4 to 7 ([#1](https://github.com/markbang/cohub-mobile/issues/1)) ([8dcb5bc](https://github.com/markbang/cohub-mobile/commit/8dcb5bc07055e469d08cb6b08a2a58416646545d))
* bump actions/dependency-review-action from 4 to 5 ([#4](https://github.com/markbang/cohub-mobile/issues/4)) ([be70655](https://github.com/markbang/cohub-mobile/commit/be70655618d52a214516ce48b98cf70781ff2212))
* bump actions/setup-node from 4 to 7 ([#3](https://github.com/markbang/cohub-mobile/issues/3)) ([62a6e36](https://github.com/markbang/cohub-mobile/commit/62a6e36df6ed49c3b2cd6b59f80d09002205fa88))
* bump actions/upload-artifact from 4 to 7 ([#2](https://github.com/markbang/cohub-mobile/issues/2)) ([9301c0d](https://github.com/markbang/cohub-mobile/commit/9301c0dcb7c2b108e129146067b85fdfe7ee4a13))
* bump googleapis/release-please-action from 4 to 5 ([#5](https://github.com/markbang/cohub-mobile/issues/5)) ([a1bca44](https://github.com/markbang/cohub-mobile/commit/a1bca446fecb1d7a15dc1c873a71b04c252f8db9))

## [1.2.1](https://github.com/markbang/cohub-mobile/compare/v1.2.0...v1.2.1) (2026-08-31)


### Fixes

* resolve mobile runtime issues ([f7e6d25](https://github.com/markbang/cohub-mobile/commit/f7e6d25d9965d9e819d362ee103a94d0fd9e6e5b))

## [1.2.0](https://github.com/markbang/cohub-mobile/compare/v1.1.0...v1.2.0) (2026-08-30)


### Features

* refine mobile navigation and controls ([5dfdd4c](https://github.com/markbang/cohub-mobile/commit/5dfdd4cf9390d2e7136ec21f17b0a1867d853e9e))


### Fixes

* improve mobile data loading and ux ([9db55b8](https://github.com/markbang/cohub-mobile/commit/9db55b86f8a6377a8e6782201264530529d8b7fe))
* limit distributed apk to arm64 ([#18](https://github.com/markbang/cohub-mobile/issues/18)) ([eedea23](https://github.com/markbang/cohub-mobile/commit/eedea23cd6114633e0a61c1b83865e5f3a1ecb33))
* publish separate Android ABI APKs ([#19](https://github.com/markbang/cohub-mobile/issues/19)) ([0195192](https://github.com/markbang/cohub-mobile/commit/0195192fc359f6c1529b37c372631a9a9c761abc))
* publish standalone Android APKs ([#20](https://github.com/markbang/cohub-mobile/issues/20)) ([976248b](https://github.com/markbang/cohub-mobile/commit/976248b83fbcca7b133e4d7abe8e5da9e8716170))


### CI

* formalize Android distribution builds ([#21](https://github.com/markbang/cohub-mobile/issues/21)) ([b960d24](https://github.com/markbang/cohub-mobile/commit/b960d241b40abc9ab7f1a7518142d05e695c6581))
* publish Android APK with releases ([#16](https://github.com/markbang/cohub-mobile/issues/16)) ([a25fa31](https://github.com/markbang/cohub-mobile/commit/a25fa31cfc45acb4b58d6d585ca10b1136934e78))

## [1.1.0](https://github.com/markbang/cohub-mobile/compare/v1.0.0...v1.1.0) (2026-08-27)


### Features

* build native Cohub mobile client ([893fb23](https://github.com/markbang/cohub-mobile/commit/893fb23c343973ed1b9b5c60444ef95e46157396))


### Fixes

* override vulnerable uuid dependency ([#13](https://github.com/markbang/cohub-mobile/issues/13)) ([91e2278](https://github.com/markbang/cohub-mobile/commit/91e2278725fbf9f024aa242c64ffa231ee1ee0f4))


### Documentation

* let release tooling own changelog header ([1815451](https://github.com/markbang/cohub-mobile/commit/181545135b93b1c6457965ec5a828d3b45ff3e1b))
* normalize changelog seed ([602e89c](https://github.com/markbang/cohub-mobile/commit/602e89cbd8a7b159d84e1e9a4535e45294420e5b))


### CI

* add mobile CI and release automation ([a17e755](https://github.com/markbang/cohub-mobile/commit/a17e7559a0259e2729d9a22c44aa5a26ef32e7b1))
* gate automatic native releases ([#15](https://github.com/markbang/cohub-mobile/issues/15)) ([becdf50](https://github.com/markbang/cohub-mobile/commit/becdf5012315483e22013cb08e4c6f7a233cd210))
* replace EAS builds with GitHub native builds ([#14](https://github.com/markbang/cohub-mobile/issues/14)) ([41890d9](https://github.com/markbang/cohub-mobile/commit/41890d9c029b6f96182aa44117d0869401985956))

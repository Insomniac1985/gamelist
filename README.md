<h1>
  <img src="assets/branding/Icon.png" alt="Gamelist logo" width="42" align="center">
  <span style="color: #e92841;">Gamelist</span>
</h1>

Gamelist is a personal game backlog and collection tracker. It runs as a self-hosted static frontend served by a Cloudflare Worker, with saved data stored in Cloudflare KV.

The app lets you switch between **Backlog**, **Shelf**, **Radar**, and **Wishlist** tabs.

Made and designed by <img src="assets/branding/shabii_logo.png" alt="Shabii" width="18" align="center"> [Shabii](https://x.com/Shabii_exe) with the help of ChatGPT Codex.

For suggestions, questions, updates, new features, or patches:
Email: <a href="mailto:shabiimitjans@gmail.com">shabiimitjans@gmail.com</a>

## Features

- Track your game collection between Gamelist and Shelf. Organize with Backlog, Upcoming, Available, Currently Playing, and Finished, with a release and preorder, all synced via the cloud.
- Organize physical and digital games on Shelf, with owners, regions, conditions, categories, selected-store prices, and PriceCharting game values.
- Search IGDB for game details, covers, trailers, store links, and price searches.
- Rate games, track yearly favorites, and export a shareable Games of the Year image.
- Refresh store prices from Available and Upcoming cards.
- Have a Twitch stream preview alongside your Currently Playing games.
- Playtime estimates from linked PlayStation, Steam, Xbox and Nintendo accounts.
- Trophy and achievement dashboards for PlayStation, Steam, and Xbox, plus Nintendo account connection.
- Customize themes and module order.
- Responsive layouts and the new mobile UI keep Backlog, Shelf, Radar, Wishlist, and quick actions together in one place.
- Easily export and import your game data.

---

<h1>
  <img src="assets/branding/Icon.png" alt="Gamelist logo" width="42" align="center">
  <span style="color: #e92841;">How To Setup Your Own Gamelist</span>
</h1>

This is the main setup path. You do not need to download a ZIP or run terminal commands. Cloudflare can import the public GitHub repository URL directly from the dashboard and automatically setup your own personal copy for you, for free.

#### Setup requirements

- <img src="https://cdn.simpleicons.org/cloudflare/F38020" alt="Cloudflare" width="18" align="center"> A Cloudflare account, to host your site.
- <img src="https://cdn.simpleicons.org/github/D0D7DE" alt="GitHub" width="18" align="center"> A GitHub account to host your site files.
- <img src="https://cdn.simpleicons.org/twitch/9146FF" alt="Twitch" width="18" align="center"> A Twitch account to access the IGDB api and get all the game data.

The setup is simple, it will take you under an hour to fully set up with the required steps. If you want to also have all the extras, it will be just under 2 hours total to fully set up the rest. But, then adding your games is a whole other story... Enjoy keeping track of your games, plan your next playthroughs, and more than anything, enjoy the hobby!

Your default Gamelist site url will be **gamelist.\***email_username**\*.workers.dev** You can change it later with a custom domain if wanted.

### 1. Start from Cloudflare

1. Open the [Cloudflare dashboard](https://dash.cloudflare.com/).
2. Go to **Workers & Pages**.
3. Click **Create application**.
4. Click **Continue with GitHub**.
5. Choose **Import a repository**.
6. Choose **Clone a public repository via GitHub URL**.
7. Add this repository URL:

```text
https://github.com/ShabiiEXE/Gamelist
```

8. Continue with the imported repository.
9. If Cloudflare sends you to GitHub, set up or sign in to your GitHub account and allow the connection.
10. Keep the default settings and click **Deploy**.
11. Once deployed, open **Overview** in the nav bar and click **Visit** to open your site.
12. If the **Visit** button is not available, open **Domains** in the nav bar and enable both URLs.
13. After your site opens, continue to **Automatic Updates** below if you want to add update sync.

### 2. Set your own private password to access settings (Adding Secrets in Cloudflare)

In order to be able to keep your site protected, and be able to edit and add your games, you need to set your own password.

This exact procedure will help you learn how to also add the other private codes you need for the other integrations.

In the Worker project settings, add your secrets through the Cloudflare website:

1. Open the [Cloudflare dashboard](https://dash.cloudflare.com/).
2. Go to **Workers & Pages**.
3. Open your Gamelist Worker.
4. Open **Settings**.
5. Open **Variables and Secrets**.
6. Click **Add**.
7. Choose **Secret** for integration app and service keys listed in this guide.
8. Enter the variable name exactly as shown below.
9. Paste the value.
10. Deploy/Save.

Add this required secret first:

```text
EDIT_PASSWORD
```

`EDIT_PASSWORD` is the password you will type in the app to unlock **Edit mode** and change your site settings and theme.

Add personal platform accounts and IGDB credentials through **Settings** in Gamelist. Use Cloudflare secrets only for service keys that still require them, as listed below.

Now **continue** the setup until you reach **Recommended Integrations**. The next integrations are **required** to make it all work properly, but the recommended ones will help you improve your experience a bit more.

### 3. Add game search and auto-fill

Game lookup requires integrating with IGDB.
IGDB authentication uses Twitch developer credentials:

1. Open the [Twitch Developer Console](https://dev.twitch.tv/console).
2. Log in with a Twitch account.
3. Make sure the account has email verification and 2FA enabled.
4. Go to **Applications**.
5. Click **Register Your Application**.
6. Use any app name, for example `Gamelist`.
7. Use `https://localhost` as the OAuth Redirect URL.
8. Set the category to **Website Integration**.
9. Set client type as **Confidential**.
10. Create the app.
11. Click the manage button on the Application you just created.
12. Copy the **Client ID**.
13. Click **Generate New Secret** and copy the **Client Secret**.
14. In Gamelist, enter **Edit mode**, open **Settings** scroll down to **Accounts**, and choose **Log in to Twitch Developer Console** to reveal the credential fields.
15. Paste the **Client ID** and **Client Secret** into Settings, then choose **Verify and connect IGDB**. Gamelist verifies the credentials and stores them encrypted.

### 4. Set up the automatic website updates/patches

To receive upcoming Gamelist feature updates, add the GitHub Actions sync workflow to your repository.

1. Once the setup is done, go to your newly added GitHub repository.
2. Go to **Actions**.
3. Click **set up a workflow yourself**.
4. Make sure the default file name is:

```text
main.yml
```

5. Then open this link [main.yml](https://github.com/ShabiiEXE/Gamelist/blob/main/.github/workflows/main.yml) to the workflow action file from the main Gamelist repository.
6. Copy the code from that file using to copy button on the top right or manually select all and copy.
7. Paste it into the empty workflow text box.
8. Commit the changes.
9. Go back to **Actions**.
10. Open **Sync from upstream**.
11. Enable the workflow if GitHub asks.
12. Click **Run workflow** once to test it.

To force an update manually later, open your repository, go to **Actions**, open **Sync from upstream**, and click **Run workflow**.
For now, let's finish this setup.

13. Go back to your repository **Code page** (Main page) and next to about press the cog button.
14. Inside the website text box add your website url
15. Open [GitHub fine-grained personal access tokens](https://github.com/settings/personal-access-tokens).
16. Click **Generate new token**.
17. Use a clear name, for example `Gamelist Cloudflare updater`.
18. Under **Resource owner**, choose the GitHub account that owns your Gamelist repository.
19. Set **No expiration** as the expiration date.
20. Under **Repository access**, choose **Only select repositories**.
21. Select only your Gamelist repository. Do not select any other repositories.
22. Under **Repository permissions**, **Add permissions** and check **Actions** and change it to **Read and write**.
23. Click **Generate token**.
24. Copy the token immediately. GitHub will not show it again.
25. Add it in Cloudflare **Variables and Secrets** as a **Secret**:

```text
GITHUB_WORKFLOW_TOKEN
```

## Recommended integrations

Platform accounts are connected in **Edit mode → Settings → Accounts**. The old per-account Cloudflare secret setup is retired; each platform now has its own connection steps in Settings. Site owners may still need Cloudflare secrets for platform service/API keys, as listed below.

### <img src="assets/platforms/playstation.png" alt="PlayStation" width="22" align="center"> PlayStation Trophies

1. Enter **Edit mode** and open **Settings**.
2. Go to the **Accounts** section.
3. Choose **Log in with PlayStation** then **Open PSN Token page**, and copy the full JSON response containing `npsso` and `expires_in`.
4. Paste the response in Settings, enter your PlayStation online ID, and confirm the connection.

The token is stored encrypted, and Settings shows the remaining time from the pasted `expires_in` value. Reconnect it when it expires.

### <img src="assets/platforms/steam.png" alt="Steam" width="22" align="center"> Steam Achievements

1. Enter **Edit mode** and open **Settings**.
2. Go to the **Accounts** section.
3. Choose **Log in with Steam**, then, open the [Steam Web API key page](https://steamcommunity.com/dev/apikey) button, register your app's domain, copy the key and paste the key.

Make sure the account's game details and library visibility are set to **Public**.

### <img src="assets/platforms/xbox.png" alt="Xbox" width="22" align="center"> Xbox Achievements

Xbox 360, Xbox One, Xbox Series and Xbox PC games can show achievements through OpenXBL.

1. Enter **Edit mode** and open **Settings**.
2. Go to the **Accounts** section.
3. Choose **Open OpenXBL API keys**, sign in to [OpenXBL](https://xbl.io/), create a personal API key, and copy it.
4. Paste the key into the OpenXBL API key field, and wait for Gamelist to verify it and identify your Xbox account.

### <img src="assets/sites/nintendo.png" alt="Nintendo" width="22" align="center"> Nintendo Account

1. Enter **Edit mode** and open **Settings**.
2. Go to the **Accounts** section.
3. Choose **Log in with Nintendo**, sign in, then Copy the link address from **Select this person** for the account you want to select.
4. Paste the copied link into Settings to finish connecting.

### <img src="https://upload.wikimedia.org/wikipedia/commons/thumb/a/a5/Google_Calendar_icon_%282020%29.svg/960px-Google_Calendar_icon_%282020%29.svg.png" alt="Google Calendar" width="22" align="center"> Google Calendar Preorder Events (ADVANCED)

When you mark a game with a release date as preordered, the Worker can add an all-day Google Calendar event named `Preorder "Game Name"`.

1. Create a new Calendar in your Google Calendar.
2. Set up a [Google Cloud](https://console.cloud.google.com/) service account with Google Calendar API access, then share the target calendar with the service account email generated with permission to make changes.

3. Add the created service account email address as a Cloudflare **Variables and Secrets** entry:

```text
GOOGLE_SERVICE_ACCOUNT_EMAIL
```

4. Add the `private_key` value from the service account JSON as another **secrets** entry:

```text
GOOGLE_PRIVATE_KEY
```

5. Add this service account email to your calendar and give it all the permissions.

6. Add the calendar ID from the calendar you are using as a **secrets** entry. You can get this from your calendar settings after:

```text
GOOGLE_CALENDAR_ID
```

---

## <img src="assets/branding/Icon.png" alt="Gamelist" width="22" align="center"> First run

1. Deploy the website.
2. Open it.
3. Click **Edit mode** and enter the `EDIT_PASSWORD` you set.
4. Open Settings.
5. Set currency, region, selected shops, default owner, account names, theme, Sync games with Shelf, and visible sections.
6. Save settings.

Those settings are stored in the Worker KV namespace.

### Available store prices data

Store prices use your selected **region**, **currency**, and **selected shops** from Settings. You can choose up to five physical stores at once.

Physical store price options:

- <img src="assets/stores/amazon.ico" alt="Amazon" width="18" align="center"> Different Amazon regional prices from Amazon.es, Amazon.co.uk, or Amazon.com, etc .depending on the users selected prefered region.
- <img src="https://cdn.simpleicons.org/ebay/E53238" alt="eBay" width="18" align="center"> eBay prices from different users listings.
- <img src="assets/stores/game.ico" alt="GAME.es" width="18" align="center"> GAME.es prices, including second hand.
- <img src="assets/stores/xtralife.ico" alt="Xtralife" width="18" align="center"> Xtralife prices.
- <img src="assets/stores/retroisland.png" alt="Retro Island NY" width="18" align="center"> Retro Island NY prices.
- <img src="https://www.google.com/s2/favicons?domain=gamestop.com&sz=32" alt="GameStop" width="18" align="center"> US GameStop prices, including second hand.
- <img src="https://www.walmart.com/favicon.ico" alt="Walmart" width="18" align="center"> US Walmart prices.

Digital games use the platform store automatically when the platform matches:

- <img src="assets/sites/nintendo.png" alt="Nintendo" width="18" align="center"> Different Nintendo regional for Nintendo Switch / Switch 2 digital games.
- <img src="assets/sites/playstation.png" alt="PlayStation" width="18" align="center"> Different PlayStation Store regional prices for PS4 / PS5 digital games .
- <img src="assets/sites/steam.png" alt="Steam" width="18" align="center"> Different Steam regional prices.
- <img src="assets/platforms/xbox.png" alt="Xbox" width="18" align="center"> Different regional Xbox Store or Xbox PC games.

<img src="https://www.pricecharting.com/images/favicon.ico" alt="PriceCharting" width="18" align="center"> Shelf collection values use PriceCharting data to track loose, complete, and new values for a matching physical game. You can search Shelf by game name or paste a PriceCharting page URL, then select the matching edition. A PriceCharting page or product ID can also be saved with a Shelf game to link its collection value. To use PriceCharting lookup and collection values, connect your token in **Edit mode → Settings → Accounts**, below Twitch. API access requires a PriceCharting Legendary subscription.

### Twitch stream preview

The Currently Playing carousel can show a Twitch preview card before the games.

To enable it:

1. Enter **Edit mode**.
2. Open **Settings**.
3. Add your Twitch username in the **Accounts** section.
4. Mark at least one currently-playing game as **Stream**.
5. Save settings.

When those are both set, Gamelist and Shelf add a Twitch preview as the first carousel item. If the channel is live, it embeds the current stream. If the channel is offline, it tries to show the latest saved stream instead. The card links directly to the configured Twitch channel.

## <img src="assets/branding/Icon.png" alt="Gamelist" width="22" align="center"> Common tasks

### Add a game

1. Enter **Edit mode** and click **Add Game**.
2. Choose **Collection**, **Radar**, or **Wishlist**.
3. Search by title or paste a supported game URL.
4. For Collection, turn on **Add to backlog** to add the game to both Backlog and Shelf. The button says **Add to Backlog and Shelf**. Leave it off to add only to Shelf.
5. Fill in game and collecting information, then save.

Preorders are managed in Radar. A preorder store and release date can create a calendar event when Google Calendar is configured.

### <img src="assets/branding/Icon_shelf.png" alt="Shelf logo" width="22" align="center"> Browse your game collection

Select **Shelf** in Gamelist's list tabs. Physical and digital games share the same collection, with a format control to filter Physical, Digital, or All. Digital tracking can be enabled in **Settings → Page design**.

### Add a digital game to your collection

1. Select **Shelf** in Gamelist.
2. In settings, enable **Track Digital Games**.
3. Enter **Edit mode**.
4. Click **Add Game**.
5. Search by title or paste an IGDB game URL.
6. Check **Digital**.
7. Set platform, owners, publisher/developer, genre, cover, notes...
8. Save.

New digital games can sync into the Gamelist as setup-needed backlog/new-addition entries when Shelf Sync is enabled.

### Create your end of year GOTY image

During December and January, Gamelist let's you pickyour yearly **Games of the year** and besides checking your statistics, it will let you turn it into a shareable image using your current theme and logo.

1. Enter **Edit mode**.
2. Go to the **Games of the year** section.
3. Make sure the current year picks are chosen or go to the dropdown and select a previous year.
4. Export the image using the **download button**.

The export follows your active theme styling.

The regular GOTY picker includes an optional **Most Anticipated** category using your Radar games, with preorders shown first under every picker sort order. It replaces Biggest Disappointment. The other categories use games you played, and yearly played statistics keep their existing scope.

Use **Select your GOTYs** before the year selector to open the public `/goty` image maker. The exported **Games played** total retains its normal text color with custom themes.

If you have a Twitch username set in Settings, the poster footer can include your Twitch channel link alongside the site link.

GOTY exports can have a theme for each year. `gotyYearThemes` is an array of `{ year, accentColor, backgroundImage }` entries, with defaults in `goty-theme.js`. The 2026 theme uses `#f2a366` and `assets/goty-backgrounds/goty-2026.png` for its poster background, heading/category colors and logo tint. Yearly backgrounds are slightly darkened in both the normal and public GOTY images. Only an exact year match applies; years without an entry use the regular theme. January 1–14 still belongs to the previous GOTY year. Enable **Force default GOTY theme**, beside **Always show Game of the year** in Settings, to use your regular theme for every year.

### Public GOTY image maker

Open `/goty` to create a personal **My Games of the Year YYYY** image without signing in. The current GOTY year (including the January 1–14 rollover) is automatic. Pick games directly in the image mockup on desktop or in a two-column grid on mobile. Use **+** after the last section to add Game Awards categories from a list (selected categories are grayed out), or choose **Add a custom category** to name a custom category. Drag desktop categories to reorder them; the saved order also applies to the downloaded image. Scroll normally over the desktop preview. Include up to eight sections and create up to three custom categories. **Most Anticipated Game** is included in the seven default categories. **Biggest Disappointment** is optional and is not included initially. Sections can be deleted, while **MY GOTY** stays included and must have a game selected before sharing. The matching year’s GOTY image theme applies automatically; years without a matching theme use the regular theme, including the January 1–14 rollover. There is no theme selector. The download button floats at the bottom right on desktop and mobile once MY GOTY has a game. On mobile, the branding strip sits at the bottom and fades away on scroll like Gamelist; download appears only while that strip is hidden. The pick count appears above the date in the desktop preview only; mobile and exported images omit it. On mobile, the category dialog scrolls, and search-only categories focus the keyboard immediately. A mobile X clears the chosen game first, then moves beside Choose your game to remove an empty category; desktop X buttons sit beside category titles. Image themes never change the page's background, colors or fonts.

Signed-in hosts can use **Import yours, Name** below the hero paragraph to copy their saved GOTY picks for the current year into the landing. Import updates matching categories, preserves unrelated local picks, and adds missing categories when there is room within the eight-category limit.

The **Choose all categories** section below the preview opens the full ballot with **Select now**. It follows the published category order with Game of the Year last, covering 24 game-focused categories. Picks advance automatically, with Previous and Next controls for reviewing choices. Progress is saved on the current device separately from the eight-category image. After all 24 picks, select any category in the grid to edit it and use **Export your winners** to download a 6 × 4, 3000 × 2400 PNG.

The landing preloads all Game Awards nominee lists in the background on entry and caches them on the device by year. The hero, regular picker and full ballot share those results, including categories with matching nominees. Returning visits reuse the stored lists; changed nominee lists refresh automatically. Failed requests can be retried, and empty results refresh after 15 minutes.

The landing uses a compact default Gamelist logo and favicon tinted to the site's main color. Both image formats use the default Gamelist logo in the header. A configured custom logo appears to the left of **Created with**, vertically centered with the credit, and both image logos use the image theme's color.

**Share your picks** downloads the image directly. The image uses the normal GOTY poster style with a larger single-line title, the chosen games, studio/publisher, tags and older release-year badges, without collection KPIs. Its footer includes **Created with** and the host `/goty` URL without the protocol on the left, with the creation date in **DD MMM YYYY** format on the right. Even numbers of picks use equal top and bottom rows; rows are centered when they fit and otherwise align left. The hero carousel shows your selected games, falling back to Game Awards GOTY nominees when there are no eligible picks. It animates the covers around a gold trophy, with front covers passing in front and matte black backs behind it, cycling through unique games before smoothly looping and excluding the host's and visitor's biggest disappointment. Swipe on mobile or drag with the mouse on desktop to advance or rewind the carousel with momentum. It respects reduced-motion preferences. Controls and cards reuse the main page's SFX and session sound toggle. Picks are stored separately on the current device and never change the shared collection. The header links to the host Gamelist and its setup guide, with matching button heights and an icon-only GitHub link on mobile. The landing always shows the Gamelist name and default logo, including its favicon. Published colors and fonts load before the page is revealed; the shared footer retains the version and author credit, with IGDB attribution beneath it.

The public `/api/goty` endpoint uses the site's IGDB credentials for search and artwork. Year-specific Game Awards nominee suggestions are maintained with their source in `goty-data.js` (currently 2026); other years support manual IGDB search. Category mappings are suggestions; surprise and disappointment always start with a personal search. No release-year restriction is applied. Duplicate names normally prefer the selected GOTY year, while Mobile, Ongoing, Fighting and Esports prefer the original release; their category keys are listed in `AWARD_CATEGORIES_ANY_RELEASE_YEAR` in `goty-data.js`. Case, accents, punctuation and IGDB alternative names are handled when matching nominees. Add future nominee lists to `AWARD_NOMINEES` after they are announced.

### Import and Export your data as CSV

Both pages have **Your data** controls at the bottom of Settings, after Store selection.

- **Gamelist games** exports/imports the digital backlog and finished game list; **Add** appends CSV rows without replacing current games.
- **Shelf games (physical and digital)** exports/imports the full Shelf collection in one CSV; **Add** appends rows from a CSV while keeping existing games.
- **GOTY** exports/imports saved Games of the year picks by year and category.
- **Finished games** exports/imports the completed-game fields that power the yearly stats views; **Add** creates new completed Gamelist entries from CSV rows.
- Arrays and objects, such as owners, tags, store links, prices, and metadata, are preserved as JSON text inside CSV cells.

This can allow you to safely create a backup of your collection and data.

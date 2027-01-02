/* V-GAMEING ACADEMY — Real Interactive Guided Onboarding & Learning Dashboard */
(function () {
  'use strict';

  var STORAGE_PREFIX = 'vgameing_academy_v1:';
  var WELCOME_SEEN_KEY = 'vgameing_academy_welcome_v1';
  var SESSION_SEEN_KEY = 'vgameing_academy_welcome_session_v1';
  var BANNER_IMG = './src/assets/images/academy_welcome_banner_1798796433176.jpg';
  var VDRIVE_IMG = './src/assets/images/vdrive_hero_city_1798795670614.jpg';

  var LEVELS = ['All', 'Beginner', 'Intermediate', 'Advanced'];

  var ACHIEVEMENTS = [
    { id: 'first_steps', title: 'First Steps', desc: 'Complete Lesson 1: Account Setup.', lessonId: 'account', icon: 'shield' },
    { id: 'explorer', title: 'Explorer', desc: 'Complete Lesson 2: Explore the Gaming Hub.', lessonId: 'hub', icon: 'compass' },
    { id: 'social_player', title: 'Social Player', desc: 'Complete Lesson 3: Friends Hub.', lessonId: 'friends', icon: 'users' },
    { id: 'economy_expert', title: 'Economy Expert', desc: 'Complete Lesson 4: V-Coins Economy.', lessonId: 'economy', icon: 'coin' },
    { id: 'creator_apprentice', title: 'Creator Apprentice', desc: 'Complete Lesson 5: Creator Studio.', lessonId: 'creator', icon: 'sparkles' },
    { id: 'master', title: 'V-GAMEING Master', desc: 'Complete all 7 Academy lessons.', requireAll: true, icon: 'crown' }
  ];

  var LESSONS = [
    {
      id: 'account',
      num: '01',
      title: 'Account Setup',
      level: 'Beginner',
      icon: 'shield',
      summary: 'Sign in safely with Google, pick your Gamer Tag, manage account details, and understand sign-out and recovery.',
      achievementId: 'first_steps',
      steps: [
        {
          title: 'Start with Google Sign-In',
          body: 'Click the Login button here to open the real sign-in window. V-Gaming uses Google sign-in only — there is no separate V-Gaming password to remember.',
          tip: 'Because sign-in uses Google, password recovery is handled directly inside your Google account settings.',
          target: '#vgLoginButton, #vgAuthBadge',
          mobileHint: 'On smaller screens, open the menu icon (☰) at the top right to see your Login status and account button.',
          beforeShow: function () { closeFloatingOverlays(); goTab('home'); }
        },
        {
          title: 'Your Live Account Badge',
          body: 'Once signed in, this area displays your Gamer Tag, verified badge (if applicable), and the Sign Out button. First-time Google users are prompted once to choose a Gamer Tag.',
          tip: 'Pick a respectful Gamer Tag up to 20 characters — you can change it later from Friends or Settings.',
          target: '#vgAuthBadge',
          mobileHint: 'Open the top-right menu (☰) or go to Settings to check your active account.',
          beforeShow: function () { closeFloatingOverlays(); goTab('home'); }
        },
        {
          title: 'Account Profile & Settings',
          body: 'Open Settings to view your player card, active email, Gamer Tag editor, and profile avatar. You can also manage preferences here.',
          tip: 'Tap Edit Gamer Tag inside this card anytime you want to update your display name.',
          target: '#settingsAccount',
          beforeShow: function () { closeFloatingOverlays(); goTab('settings'); }
        },
        {
          title: 'Signing Out & Account Safety',
          body: 'When using a shared device, use Log Out inside Settings (or [Sign Out] in the top bar). Session / Device Info under Privacy & Security lets you verify if your session is active.',
          tip: 'Account deletion is protected and requires contacting V-Gaming support/admin so no one can wipe an account from the browser.',
          target: '#settingsAccount .vg-account-footer',
          beforeShow: function () { closeFloatingOverlays(); goTab('settings'); }
        }
      ]
    },
    {
      id: 'hub',
      num: '02',
      title: 'Explore the Gaming Hub',
      level: 'Beginner',
      icon: 'compass',
      summary: 'Learn the homepage layout, browse 3D and 2D games, search the Seed Vault, and move smoothly back to the hub.',
      achievementId: 'explorer',
      steps: [
        {
          title: 'Main Navigation Sidebar',
          body: 'Use the clean expandable groups to jump between Home, Minecraft (Seed Vault, Minecraft Tools, Community, Boss Fights, Skin Maker, Challenges, Daily Quiz), Gaming (Arcade, Leaderboard), Account (My Profile, Account Settings, Security, Notifications, V-Cash / Wallet), Friends Hub, Creator Studio, and Academy.',
          tip: 'Click any section header to expand or collapse its links, or use the Collapse button at the top of the sidebar on desktop.',
          target: '#navLinks',
          mobileHint: 'On phones, tap the menu button (☰) at the top right or use the quick taskbar at the bottom.',
          beforeShow: function () { closeFloatingOverlays(); goTab('home'); }
        },
        {
          title: 'Flagship 3D Game: V-GAMEING DRIVE',
          body: 'Your homepage highlights V-GAMEING DRIVE — a 3D open-world driving simulator featuring 10 cars, 2 superbikes, live AI traffic, weather, day/night cycles, and missions. Click PLAY V-DRIVE anytime to launch it.',
          tip: 'Scroll down on the homepage to preview scenes and read features, or see the smaller Featured Games section below.',
          target: '#tab-home .vdf-hero',
          beforeShow: function () { closeFloatingOverlays(); goTab('home'); }
        },
        {
          title: '2D Browser Games in the Arcade',
          body: 'Open Arcade to play instant browser mini-games: Reaction Test, Click-Speed (CPS), and Zombie Defense, plus a quick launch card for V-GAMEING DRIVE.',
          tip: 'When a game is open, click "← Back to Arcade" at the top left of the arena to exit cleanly and return to the hub.',
          target: '#arcadeMenu',
          beforeShow: function () { closeFloatingOverlays(); goTab('arcade'); }
        },
        {
          title: 'World Boss Raid & STEM Quests',
          body: 'Boss Fight hosts the shared Ender Dragon World Raid where every player strike counts toward the 100,000-hit goal. You can also join one of three factions.',
          tip: 'Visit Challenges for the 4 playable Creator’s Quest STEM games and the random Challenge Generator, or open Daily Quiz to test Minecraft knowledge.',
          target: '#bossFightApp',
          beforeShow: function () { closeFloatingOverlays(); goTab('boss-fight'); }
        },
        {
          title: 'Browse & Search the Seed Vault',
          body: 'V-Gaming does not have a global game search bar yet — instead, use this live search box in Seed Vault to filter Minecraft seeds by biome, structure, version, or seed number.',
          tip: 'Leaderboard also lets you switch between Reaction, CPS, and Zombie scoreboards.',
          target: '#seedSearchInput',
          beforeShow: function () { closeFloatingOverlays(); goTab('seeds'); }
        }
      ]
    },
    {
      id: 'friends',
      num: '03',
      title: 'Friends Hub',
      level: 'Beginner',
      icon: 'users',
      summary: 'Find players, send and accept friend requests, check online status, chat, duel 1v1, and manage call & squad settings.',
      achievementId: 'social_player',
      steps: [
        {
          title: 'Open Friends Hub',
          body: 'Friends Hub ↗ is your single home for friends, incoming requests, accepted friends, text chat, 1v1 duels, Player Discovery, Looking For Group (LFG) squad rooms, and voice/video call settings.',
          tip: 'Google login is required before entering Friends Hub or sending requests.',
          target: '#navLinks a[href="./friends.html"]',
          mobileHint: 'Open the top-right menu (☰) and select Friends Hub ↗.',
          beforeShow: function () { closeFloatingOverlays(); goTab('home'); }
        },
        {
          title: 'Send & Accept Friend Requests',
          body: function () {
            return isSignedIn()
              ? 'Enter an existing player’s exact Gamer Tag here and press Send Request. Players must accept before you appear on each other’s friends list.'
              : 'Sign in with Google first to unlock this tab. Once signed in, enter an exact Gamer Tag to send a request — players must accept before you become friends.';
          },
          tip: 'Incoming requests appear right next to this form with Accept/Decline controls and a Refresh button.',
          target: function () { return isSignedIn() ? '#friendForm' : '#vgLoginButton, #vgAuthBadge'; },
          beforeShow: function () {
            closeFloatingOverlays();
            goTab(isSignedIn() ? 'friends' : 'home');
          }
        },
        {
          title: 'Profiles, Presence & Text Chat',
          body: function () {
            return isSignedIn()
              ? 'Your accepted friends list lets you open real-time Friend Text Chat, view player avatars, and see online, idle, or in-game presence status synced live.'
              : 'When signed in, Friends shows each friend’s avatar, online/idle/in-game status, and a button to launch private Friend Text Chat.';
          },
          tip: 'Inside Friends Hub ↗, Player Discovery lets you browse players and customize your profile picture.',
          target: function () { return isSignedIn() ? '#friendsList' : '#navLinks a[href="./friends.html"]'; },
          beforeShow: function () {
            closeFloatingOverlays();
            goTab(isSignedIn() ? 'friends' : 'home');
          }
        },
        {
          title: '1v1 Duels, Squad Rooms & Calling',
          body: function () {
            return isSignedIn()
              ? 'Use this section to invite an accepted friend to a friendly 1v1 Reaction Test or CPS duel (no V-Coin wagers). For voice/video calling, ringtones, Do Not Disturb, quiet hours, and LFG squad rooms, open Friends Hub ↗.'
              : 'Inside Friends Hub ↗ you can create safe LFG squad rooms, review join requests, send 1v1 Arcade invites, and configure voice/video calling with Do Not Disturb and quiet hours.';
          },
          tip: 'Call push notifications and sound preferences are saved to your account in Friends Hub.',
          target: function () { return isSignedIn() ? '#vgDuelChallengeSection' : '#navLinks a[href="./friends.html"]'; },
          beforeShow: function () {
            closeFloatingOverlays();
            goTab(isSignedIn() ? 'friends' : 'home');
          }
        }
      ]
    },
    {
      id: 'economy',
      num: '04',
      title: 'V-Coins Economy',
      level: 'Intermediate',
      icon: 'coin',
      summary: 'Understand V-Coins and V-Cores (the platform’s virtual currency), how to earn legitimately, and how unlocks work.',
      achievementId: 'economy_expert',
      steps: [
        {
          title: 'Open the V-Coin Exchange',
          body: 'V-Gaming’s real economy uses V-Coins and rare V-Cores (you may hear players call it V-Cash). Click this floating button anytime to view your live balance, daily rewards, and shop.',
          tip: 'This academy lesson never changes your balance or triggers any purchase.',
          target: '#vgCoinLauncher',
          beforeShow: function () { closeFloatingOverlays(); goTab('home'); }
        },
        {
          title: 'Your Balance & History Note',
          body: 'Your account-bound V-Coin and V-Core balances load directly from the server here. Note honestly: the wallet does not yet include an itemized transaction ledger — instead, check Your Inventory below to see unlocked items.',
          tip: 'Sign in with Google so your balance and cosmetics stay linked to your account.',
          target: '#vgCoinBigBalance',
          beforeShow: function () { goTab('home'); openCoinOverlay(); }
        },
        {
          title: 'Legitimate Ways to Earn',
          body: 'Earn V-Coins legitimately through server-checked Daily Missions (Daily Login +30, Seed Explorer +40, Arcade Player +50) and one-time codes inside the Secret Code Vault. Each mission resets once per UTC day.',
          tip: 'Daily Missions inside the Tools tab award local profile XP — separate from server-stored V-Coins.',
          target: '#vgSecretCode',
          beforeShow: function () { goTab('home'); openCoinOverlay(); }
        },
        {
          title: 'Shop, V-Cores & Inventory',
          body: 'Spend V-Coins on avatars, chat colors, flairs, themes, titles, mystery crates, editor packs, or hidden seeds — or forge 1,000 V-Coins into 1 V-Core. Earned rewards (missions/codes) grow your wallet, while purchased items appear inside Your Inventory here.',
          tip: 'Unlocked themes show an EQUIP button right next to them in Your Inventory.',
          target: '#vgCoinInventory',
          beforeShow: function () { goTab('home'); openCoinOverlay(); }
        }
      ]
    },
    {
      id: 'creator',
      num: '05',
      title: 'Creator Studio',
      level: 'Intermediate',
      icon: 'sparkles',
      summary: 'Explore Creator Studio’s AI Copilot, thumbnail tools, free generators, Minecraft calculators, and Skin Maker.',
      achievementId: 'creator_apprentice',
      steps: [
        {
          title: 'Launch Creator Studio',
          body: 'Click Creator Studio ↗ to open your dedicated video-planning workspace. Sign in inside Creator Studio to manage a project, save ideas, and unlock AI features.',
          tip: 'New Creator accounts start with 2 free generation credits for AI tasks; text tasks cost 1–3 credits and AI thumbnails cost 5 credits.',
          target: '#navLinks a[href="./creator-tools/"]',
          mobileHint: 'Open the top-right menu (☰) and select Creator Studio ↗.',
          beforeShow: function () { closeFloatingOverlays(); goTab('home'); }
        },
        {
          title: 'AI Copilot, Thumbnails & Free Tools',
          body: 'Inside Creator Studio you’ll find AI Creator Copilot (Complete Video Pack, Hook Doctor, Idea Lab, Retention Coach, Shorts Repurposer), the FLUX Thumbnail Studio, and a live YouTube Thumbnail & Title Tester — plus 8 free tools like Hook, Outline, Title, Tag, and Description generators.',
          tip: 'Beginner example: paste "I survived 100 days in a snowy village" into Hook Doctor or the free Opening Hook Generator to compare stronger video intros.',
          target: '#tab-home .vdf-utils',
          beforeShow: function () { closeFloatingOverlays(); goTab('home'); }
        },
        {
          title: 'Minecraft Tools & Daily Missions',
          body: 'Inside the Minecraft menu, Minecraft Tools gives you 6 handy calculators (XP, Enchantment Cost, Nether ↔ Overworld, Stack, Smelting, Redstone) plus 4 Daily Missions with evidence verification for local XP.',
          tip: 'Open Skin Maker inside the Minecraft menu to design and export Minecraft skins.',
          target: '#vgMissionProgress',
          beforeShow: function () { closeFloatingOverlays(); goTab('tools'); }
        },
        {
          title: 'Skin Maker',
          body: 'Use Skin Maker to create custom Minecraft skins right in your browser. It opens as a full standalone workspace inside the Minecraft navigation group.',
          tip: 'All Academy navigation links point to real live pages inside V-Gaming.',
          target: '#navLinks .vg-nav-group[data-nav-group="minecraft"], #navLinks a[href="./minecraft-skin-maker/"]',
          mobileHint: 'Open the menu icon (☰), expand Minecraft, and select Skin Maker ↗.',
          beforeShow: function () { closeFloatingOverlays(); if (typeof window.setVgNavGroupOpen === 'function') window.setVgNavGroupOpen('minecraft', true, false); goTab('home'); }
        }
      ]
    },
    {
      id: 'personalisation',
      num: '06',
      title: 'Profile & Personalisation',
      level: 'Intermediate',
      icon: 'sliders',
      summary: 'Customize appearance, sounds, music, avatar, default Minecraft edition, notifications, and privacy controls.',
      steps: [
        {
          title: 'Avatar & Player Identity',
          body: 'Choose your quick profile avatar here and review your account email and Gamer Tag. Cosmetics you unlock in the V-Coin Exchange (like themes) stay tied to your account.',
          tip: 'To upload a custom profile picture for Friends Hub, use the Picture button inside the Friends tab or Friends Hub.',
          target: '#settingsAccount',
          beforeShow: function () { closeFloatingOverlays(); goTab('settings'); }
        },
        {
          title: 'Appearance, Audio & Animations',
          body: 'Toggle Dark / Light mode, neon effects, sound effects, background music volume, and UI animations right here. Preferences save automatically on this device.',
          tip: 'Turning off both sound effects and background music mutes all site audio.',
          target: '#setThemeBtn',
          beforeShow: function () { closeFloatingOverlays(); goTab('settings'); }
        },
        {
          title: 'Notification Preferences',
          body: 'Choose which alerts V-Gaming displays — achievement unlocks, leaderboard rank changes, challenge completions, new seeds, and master notifications — plus notification sounds below.',
          tip: 'Voice/video call ringtones and quiet hours are managed separately inside Friends Hub.',
          target: '#setNotifMasterBtn',
          beforeShow: function () { closeFloatingOverlays(); goTab('settings'); }
        },
        {
          title: 'Privacy & Data Controls',
          body: 'Control whether your profile is public and whether your username appears on the leaderboard. You can also reset preferences, clear local device data, or check session status here.',
          tip: 'Open V-CORE (bottom taskbar) anytime to view your browser Trophy Case and Redstone Sandbox.',
          target: '#setPublicProfileBtn',
          beforeShow: function () { closeFloatingOverlays(); goTab('settings'); }
        }
      ]
    },
    {
      id: 'community',
      num: '07',
      title: 'Community & Extra Features',
      level: 'Advanced',
      icon: 'globe',
      summary: 'Explore Community Hub, leaderboards, videos, Shorts, live announcements, V-Gaming AI chat, and where to get help.',
      steps: [
        {
          title: 'Community Hub Panels',
          body: 'Switch between Verified Community Seeds (with a submission form reviewed by moderators), Redstone Lab, Mob & Loot Field Guide, and Find a Squad (which links straight to LFG inside Friends Hub).',
          tip: 'Only moderator-verified seeds appear publicly in the Community Seed DB.',
          target: '#tab-community .community-tab',
          beforeShow: function () { closeFloatingOverlays(); goTab('community'); }
        },
        {
          title: 'Global Leaderboard',
          body: 'Compare scores across Reaction Test, Click-Speed (CPS), and Zombie Defense. Use these tabs to switch between game rankings.',
          tip: 'Your leaderboard visibility respects the Privacy setting you saw in Lesson 6.',
          target: '#tab-leaderboard .flex',
          beforeShow: function () { closeFloatingOverlays(); goTab('leaderboard'); }
        },
        {
          title: 'Videos, Shorts & Announcements',
          body: 'Check the Videos and Shorts tabs for featured Minecraft channel content. Important live platform announcements appear as dismissible banners at the top of the screen when broadcast by admins.',
          tip: 'Revisit the homepage showcase anytime to check flagship V-GAMEING DRIVE highlights.',
          target: '#navLinks',
          mobileHint: 'Check the top of the screen for live announcements when broadcast by admins.',
          beforeShow: function () { closeFloatingOverlays(); goTab('youtube'); }
        },
        {
          title: 'Getting Help & V-Gaming AI',
          body: 'Click this assistant button anytime for quick help navigating V-Gaming or answering gaming questions. For account or site support, use Contact inside Creator Studio or Session / Device Info in Settings.',
          tip: 'Completing this final lesson finishes the entire V-GAMEING Academy and unlocks V-GAMEING Master!',
          target: '#vgChatButton',
          beforeShow: function () { closeFloatingOverlays(); goTab('home'); }
        }
      ]
    }
  ];

  // Runtime state
  var state = { completed: {}, lastLessonId: 'account', updatedAt: 0 };
  var currentFilter = 'All';
  var activeLesson = null;
  var activeStepIdx = 0;
  var tourActive = false;
  var rafId = null;
  var lastKnownUserId = null;
  var openedCoinForTour = false;
  var openedMobileMenuForTour = false;
  var authPollTimer = null;

  function esc(str) {
    return String(str == null ? '' : str).replace(/[&<>"']/g, function (ch) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
    });
  }

  function isSignedIn() {
    return !!(window.vgAuthUser && window.vgAuthUser.id);
  }

  function getUserKey() {
    return isSignedIn() ? String(window.vgAuthUser.id) : 'guest';
  }

  function storageKey(forKey) {
    return STORAGE_PREFIX + (forKey || getUserKey());
  }

  function prefersReducedMotion() {
    return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }

  function iconSvg(name, size) {
    var s = size || 20;
    var paths = {
      shield: '<path d="M12 3l7 3v6c0 5-3.4 8.2-7 9-3.6-.8-7-4-7-9V6l7-3z"/><path d="M9.5 12.2l1.8 1.8 3.6-3.8"/>',
      compass: '<circle cx="12" cy="12" r="9"/><path d="M15.8 8.2l-2.3 5.3-5.3 2.3 2.3-5.3z"/>',
      users: '<path d="M16 19v-1.5a3.5 3.5 0 0 0-3.5-3.5h-5A3.5 3.5 0 0 0 4 17.5V19"/><circle cx="10" cy="7.5" r="3"/><path d="M20 19v-1a3 3 0 0 0-2.2-2.9M15.2 4.8a3 3 0 0 1 0 5.4"/>',
      coin: '<circle cx="12" cy="12" r="8.5"/><path d="M9.5 10c0-1.1 1.1-2 2.5-2s2.5.9 2.5 2-1.1 2-2.5 2-2.5.9-2.5 2 1.1 2 2.5 2 2.5-.9 2.5-2M12 6.5v11"/>',
      sparkles: '<path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z"/><path d="M19 4v3M20.5 5.5h-3M5 17v2.5M6.2 18.2H3.8"/>',
      sliders: '<path d="M4 7h10M18 7h2M4 17h4M12 17h8M4 12h16"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/>',
      globe: '<circle cx="12" cy="12" r="9"/><path d="M3.5 9h17M3.5 15h17M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>',
      crown: '<path d="M3 18h18l-2-10-4.5 4L12 6l-2.5 6L5 8l-2 10z"/>',
      check: '<path d="M5 12.5l4.2 4.2L19 7"/>',
      play: '<path d="M8 6l10 6-10 6V6z"/>',
      arrowRight: '<path d="M5 12h14M13 6l6 6-6 6"/>',
      arrowLeft: '<path d="M19 12H5M11 18l-6-6 6-6"/>',
      rotate: '<path d="M4 12a8 8 0 1 0 2.3-5.6L4 8.7V4"/>'
    };
    return '<svg width="' + s + '" height="' + s + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (paths[name] || paths.compass) + '</svg>';
  }

  function loadState() {
    var base = { completed: {}, lastLessonId: 'account', updatedAt: 0 };
    try {
      var raw = localStorage.getItem(storageKey());
      if (raw) {
        var parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          base.completed = parsed.completed && typeof parsed.completed === 'object' ? parsed.completed : {};
          if (parsed.lastLessonId) base.lastLessonId = String(parsed.lastLessonId);
          base.updatedAt = Number(parsed.updatedAt || 0);
        }
      }
    } catch (e) {}

    // Merge guest progress smoothly on first sign-in so nothing is lost
    if (isSignedIn()) {
      try {
        var guestRaw = localStorage.getItem(storageKey('guest'));
        if (guestRaw) {
          var guest = JSON.parse(guestRaw);
          if (guest && guest.completed && Object.keys(base.completed).length === 0) {
            base.completed = Object.assign({}, guest.completed);
          }
        }
      } catch (e) {}

      // Merge remote Supabase user_metadata progress if present (read-only merge)
      var remote = window.vgAuthUser && window.vgAuthUser.user_metadata && window.vgAuthUser.user_metadata.vg_academy_v1;
      if (remote && typeof remote === 'object') {
        if (remote.completed && typeof remote.completed === 'object') {
          base.completed = Object.assign({}, remote.completed, base.completed);
        }
        if (remote.updatedAt && Number(remote.updatedAt) > base.updatedAt && remote.lastLessonId) {
          base.lastLessonId = String(remote.lastLessonId);
          base.updatedAt = Number(remote.updatedAt);
        }
      }
    }
    state = base;
    lastKnownUserId = getUserKey();
  }

  function saveState() {
    state.updatedAt = Date.now();
    try {
      localStorage.setItem(storageKey(), JSON.stringify(state));
    } catch (e) {}
    // Non-blocking sync to Supabase Auth user_metadata for signed-in users
    if (isSignedIn() && typeof window.vgSupabase !== 'undefined' && window.vgSupabase && window.vgSupabase.auth) {
      try {
        var compact = {
          completed: state.completed,
          lastLessonId: state.lastLessonId,
          updatedAt: state.updatedAt
        };
        window.vgSupabase.auth.updateUser({ data: { vg_academy_v1: compact } }).catch(function () {});
      } catch (e) {}
    }
  }

  function markWelcomeSeen() {
    try { localStorage.setItem(WELCOME_SEEN_KEY, 'done'); } catch (e) {}
    try { sessionStorage.setItem(SESSION_SEEN_KEY, 'done'); } catch (e) {}
  }

  function hasSeenWelcome() {
    try {
      if (localStorage.getItem(WELCOME_SEEN_KEY) === 'done') return true;
      if (sessionStorage.getItem(SESSION_SEEN_KEY) === 'done') return true;
    } catch (e) {
      return false;
    }
    return false;
  }

  function completedCount() {
    var count = 0;
    for (var i = 0; i < LESSONS.length; i++) {
      if (state.completed[LESSONS[i].id]) count++;
    }
    return count;
  }

  function progressPct() {
    return Math.round((completedCount() / LESSONS.length) * 100);
  }

  function isAchievementUnlocked(ach) {
    if (ach.requireAll) return completedCount() === LESSONS.length;
    return !!state.completed[ach.lessonId];
  }

  function unlockedAchievementCount() {
    var n = 0;
    for (var i = 0; i < ACHIEVEMENTS.length; i++) {
      if (isAchievementUnlocked(ACHIEVEMENTS[i])) n++;
    }
    return n;
  }

  function getNextLesson() {
    for (var i = 0; i < LESSONS.length; i++) {
      if (!state.completed[LESSONS[i].id]) return LESSONS[i];
    }
    return LESSONS[0];
  }

  function goTab(tabId) {
    if (typeof window.switchTab === 'function') {
      window.switchTab(tabId);
    }
  }

  function openCoinOverlay() {
    var overlay = document.getElementById('vgCoinOverlay');
    if (overlay && !overlay.classList.contains('vg-open')) {
      var btn = document.getElementById('vgCoinLauncher');
      if (btn) btn.click();
      openedCoinForTour = true;
    }
  }

  function closeFloatingOverlays() {
    if (openedCoinForTour) {
      var overlay = document.getElementById('vgCoinOverlay');
      if (overlay && overlay.classList.contains('vg-open')) {
        overlay.classList.remove('vg-open');
        overlay.setAttribute('aria-hidden', 'true');
      }
      openedCoinForTour = false;
    }
    if (openedMobileMenuForTour) {
      var nav = document.getElementById('navLinks');
      if (nav && nav.classList.contains('flex-col')) {
        if (typeof window.toggleMobileMenu === 'function') window.toggleMobileMenu();
      }
      openedMobileMenuForTour = false;
    }
  }

  function findVisibleTarget(selectorOrFn) {
    var sel = typeof selectorOrFn === 'function' ? selectorOrFn() : selectorOrFn;
    if (!sel) return null;
    var parts = String(sel).split(',');
    for (var i = 0; i < parts.length; i++) {
      var q = parts[i].trim();
      if (!q) continue;
      var el = null;
      try { el = document.querySelector(q); } catch (e) { el = null; }
      if (!el) continue;
      var rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0 && getComputedStyle(el).visibility !== 'hidden') {
        return el;
      }
    }
    return null;
  }

  /* ================= DASHBOARD RENDERER ================= */
  function renderDashboard() {
    var mount = document.getElementById('tab-academy');
    if (!mount) return;

    var done = completedCount();
    var total = LESSONS.length;
    var pct = progressPct();
    var nextLesson = getNextLesson();
    var achCount = unlockedAchievementCount();
    var signedInLabel = isSignedIn()
      ? 'Progress synced to ' + esc(window.vgProfile && window.vgProfile.gamer_tag ? window.vgProfile.gamer_tag : (window.vgAuthUser.email || 'your account'))
      : 'Saved locally on this browser · Sign in with Google to sync progress';

    var filtered = LESSONS.filter(function (l) {
      return currentFilter === 'All' || l.level === currentFilter;
    });

    var filterHtml = LEVELS.map(function (lv) {
      var active = currentFilter === lv;
      return '<button type="button" class="vga-filter-btn' + (active ? ' is-active' : '') + '" data-vga-filter="' + lv + '">' + lv + '</button>';
    }).join('');

    var lessonsHtml = filtered.map(function (lesson) {
      var isDone = !!state.completed[lesson.id];
      var isNext = !isDone && nextLesson.id === lesson.id;
      var ctaLabel = isDone ? 'Replay Lesson' : (isNext ? 'Continue Learning' : 'Start Lesson');
      var statusText = isDone ? 'Completed' : (isNext ? 'Up Next' : 'Incomplete');
      return (
        '<article class="vga-lesson-card' + (isDone ? ' is-done' : '') + (isNext ? ' is-next' : '') + '">' +
          '<div class="vga-lesson-top">' +
            '<div class="vga-lesson-icon">' + iconSvg(lesson.icon, 22) + '</div>' +
            '<div class="vga-lesson-meta">' +
              '<span>Lesson ' + lesson.num + '</span>' +
              '<span aria-hidden="true">·</span>' +
              '<span>' + esc(lesson.level) + '</span>' +
              '<span aria-hidden="true">·</span>' +
              '<span>' + lesson.steps.length + ' steps</span>' +
            '</div>' +
          '</div>' +
          '<h3>' + esc(lesson.title) + '</h3>' +
          '<p>' + esc(lesson.summary) + '</p>' +
          '<div class="vga-lesson-foot">' +
            '<span class="vga-status' + (isDone ? ' is-done' : '') + '">' + (isDone ? iconSvg('check', 14) : '') + esc(statusText) + '</span>' +
            '<button type="button" class="vga-card-btn' + (isDone ? ' is-ghost' : '') + '" data-vga-start="' + esc(lesson.id) + '">' +
              (isDone ? iconSvg('rotate', 14) : iconSvg('play', 14)) +
              '<span>' + ctaLabel + '</span>' +
            '</button>' +
          '</div>' +
        '</article>'
      );
    }).join('');

    var achHtml = ACHIEVEMENTS.map(function (ach) {
      var unlocked = isAchievementUnlocked(ach);
      return (
        '<article class="vga-ach-card' + (unlocked ? ' is-unlocked' : '') + '">' +
          '<div class="vga-ach-icon">' + iconSvg(ach.icon, 20) + '</div>' +
          '<div class="vga-ach-copy">' +
            '<strong>' + esc(ach.title) + '</strong>' +
            '<span>' + esc(ach.desc) + '</span>' +
          '</div>' +
          '<span class="vga-ach-state">' + (unlocked ? 'Unlocked' : 'Locked') + '</span>' +
        '</article>'
      );
    }).join('');

    mount.innerHTML =
      '<div class="vga-hero">' +
        '<img class="vga-hero-bg" src="' + BANNER_IMG + '" alt="V-GAMEING Academy command room overlooking a twilight city" referrerpolicy="no-referrer">' +
        '<div class="vga-hero-scrim" aria-hidden="true"></div>' +
        '<div class="vga-hero-inner">' +
          '<div class="vga-hero-copy">' +
            '<div class="vga-eyebrow">Interactive Onboarding · 7 Guided Lessons · Beginner to Advanced</div>' +
            '<h1 id="vgaDashboardHeading">V-GAMEING <span>ACADEMY</span></h1>' +
            '<p class="vga-hero-lead">Learn the real V-Gaming interface step by step with live spotlight guidance. Click real buttons, explore every hub, and replay any lesson whenever you want.</p>' +
            '<div class="vga-hero-actions">' +
              '<button type="button" class="vga-btn-primary" id="vgaContinueBtn">' +
                iconSvg('play', 16) +
                '<span>' + (done === total ? 'Replay Lesson 1' : (done === 0 ? 'Start Guided Tour' : 'Continue Learning')) + '</span>' +
              '</button>' +
              '<button type="button" class="vga-btn-secondary" id="vgaOpenWelcomeBtn">Welcome Screen</button>' +
            '</div>' +
            '<p class="vga-sync-note">' + signedInLabel + '</p>' +
          '</div>' +
          '<div class="vga-progress-panel" aria-label="Academy progress">' +
            '<div class="vga-progress-head">' +
              '<span>Course Progress</span>' +
              '<strong class="vga-num">' + pct + '%</strong>' +
            '</div>' +
            '<div class="vga-progress-track" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + pct + '">' +
              '<div class="vga-progress-fill" style="width:' + pct + '%"></div>' +
            '</div>' +
            '<div class="vga-progress-stats">' +
              '<div><strong class="vga-num">' + done + ' / ' + total + '</strong><span>Lessons completed</span></div>' +
              '<div><strong class="vga-num">' + achCount + ' / ' + ACHIEVEMENTS.length + '</strong><span>Academy badges</span></div>' +
            '</div>' +
          '</div>' +
        '</div>' +
      '</div>' +

      '<section class="vga-section" aria-labelledby="vgaCurriculumHeading">' +
        '<div class="vga-section-head">' +
          '<div>' +
            '<h2 id="vgaCurriculumHeading">Guided Lessons</h2>' +
            '<p>Every lesson highlights real UI controls, lets you interact freely, and scrolls straight to each section.</p>' +
          '</div>' +
          '<div class="vga-filter-bar" role="group" aria-label="Filter lessons by level">' + filterHtml + '</div>' +
        '</div>' +
        '<div class="vga-lessons-grid">' + lessonsHtml + '</div>' +
      '</section>' +

      '<section class="vga-section" aria-labelledby="vgaBadgesHeading">' +
        '<div class="vga-section-head">' +
          '<div>' +
            '<h2 id="vgaBadgesHeading">Academy Achievements</h2>' +
            '<p>Learning badges track your Academy milestones locally and in your synced profile metadata. They do not alter V-Coins, V-Cores, skins, or purchases.</p>' +
          '</div>' +
        '</div>' +
        '<div class="vga-ach-grid">' + achHtml + '</div>' +
      '</section>' +

      '<div class="vga-footer-note">' +
        '<span>Want to start fresh?</span>' +
        '<button type="button" class="vga-link-btn" id="vgaResetProgressBtn">Reset Academy progress</button>' +
      '</div>';

    var continueBtn = document.getElementById('vgaContinueBtn');
    if (continueBtn) {
      continueBtn.addEventListener('click', function () {
        startLesson(nextLesson.id, 0);
      });
    }
    var welcomeBtn = document.getElementById('vgaOpenWelcomeBtn');
    if (welcomeBtn) {
      welcomeBtn.addEventListener('click', function () {
        openWelcome(true);
      });
    }
    var resetBtn = document.getElementById('vgaResetProgressBtn');
    if (resetBtn) {
      resetBtn.addEventListener('click', function () {
        if (resetBtn.dataset.confirm === 'true') {
          state = { completed: {}, lastLessonId: 'account', updatedAt: Date.now() };
          saveState();
          renderDashboard();
        } else {
          resetBtn.dataset.confirm = 'true';
          resetBtn.textContent = 'Click again to confirm reset';
          setTimeout(function () {
            if (resetBtn.isConnected) {
              delete resetBtn.dataset.confirm;
              resetBtn.textContent = 'Reset Academy progress';
            }
          }, 4000);
        }
      });
    }
    mount.querySelectorAll('[data-vga-filter]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        currentFilter = btn.getAttribute('data-vga-filter') || 'All';
        renderDashboard();
      });
    });
    mount.querySelectorAll('[data-vga-start]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        startLesson(btn.getAttribute('data-vga-start'), 0);
      });
    });
  }

  /* ================= WELCOME EXPERIENCE ================= */
  function ensureWelcomeEl() {
    var existing = document.getElementById('vgaWelcomeOverlay');
    if (existing) return existing;

    var wrap = document.createElement('div');
    wrap.id = 'vgaWelcomeOverlay';
    wrap.setAttribute('role', 'dialog');
    wrap.setAttribute('aria-modal', 'true');
    wrap.setAttribute('aria-labelledby', 'vgaWelcomeTitle');
    wrap.innerHTML =
      '<div class="vga-welcome-shell">' +
        '<div class="vga-welcome-visual">' +
          '<img class="vga-welcome-banner" src="' + BANNER_IMG + '" alt="V-GAMEING Academy esports room overlooking Tokyo at twilight" referrerpolicy="no-referrer">' +
          '<div class="vga-welcome-visual-scrim" aria-hidden="true"></div>' +
          '<div class="vga-welcome-preview">' +
            '<img src="' + VDRIVE_IMG + '" alt="V-GAMEING DRIVE flagship homepage preview" referrerpolicy="no-referrer">' +
            '<div><span>Featured Flagship</span><strong>V-GAMEING DRIVE</strong></div>' +
          '</div>' +
        '</div>' +
        '<div class="vga-welcome-body">' +
          '<div class="vga-welcome-top">' +
            '<div class="vga-eyebrow">V-GAMEING ACADEMY</div>' +
            '<span class="vga-welcome-pct vga-num" id="vgaWelcomePct">0 / 7 completed · 0%</span>' +
          '</div>' +
          '<div class="vga-progress-track vga-welcome-track"><div class="vga-progress-fill" id="vgaWelcomeFill" style="width:0%"></div></div>' +
          '<h2 id="vgaWelcomeTitle">Welcome to V-Gaming. Let us show you around.</h2>' +
          '<p class="vga-welcome-lead">Take a fast, interactive walkthrough built directly on top of the live platform — highlighting real buttons for V-GAMEING DRIVE, Arcade games, Friends Hub, V-Coins, Creator Studio, and settings.</p>' +
          '<ul class="vga-welcome-pillars">' +
            '<li>' + iconSvg('compass', 16) + '<span><strong>3D &amp; 2D Games</strong> — V-GAMEING DRIVE, Arcade, World Raid &amp; Seeds</span></li>' +
            '<li>' + iconSvg('users', 16) + '<span><strong>Friends &amp; Squads</strong> — Requests, chat, duels, LFG &amp; calls</span></li>' +
            '<li>' + iconSvg('coin', 16) + '<span><strong>V-Coins &amp; Creator Studio</strong> — Economy, AI Copilot &amp; tools</span></li>' +
          '</ul>' +
          '<div class="vga-welcome-actions">' +
            '<button type="button" class="vga-btn-primary" id="vgaWelcomeStart">' + iconSvg('play', 16) + '<span>Start Tour</span></button>' +
            '<button type="button" class="vga-btn-secondary" id="vgaWelcomeExplore">Explore Myself</button>' +
            '<button type="button" class="vga-btn-quiet" id="vgaWelcomeSkip">Skip</button>' +
          '</div>' +
          '<div class="vga-welcome-foot">' +
            '<span>7 short lessons · Replay anytime from Academy in navigation</span>' +
            '<button type="button" class="vga-link-btn" id="vgaWelcomeDash">Open Academy Dashboard</button>' +
          '</div>' +
        '</div>' +
      '</div>';
    document.body.appendChild(wrap);

    document.getElementById('vgaWelcomeStart').addEventListener('click', function () {
      markWelcomeSeen();
      closeWelcome();
      var next = getNextLesson();
      startLesson(next.id, 0);
    });
    document.getElementById('vgaWelcomeExplore').addEventListener('click', function () {
      markWelcomeSeen();
      closeWelcome();
    });
    document.getElementById('vgaWelcomeSkip').addEventListener('click', function () {
      markWelcomeSeen();
      closeWelcome();
    });
    document.getElementById('vgaWelcomeDash').addEventListener('click', function () {
      markWelcomeSeen();
      closeWelcome();
      openDashboard();
    });
    wrap.addEventListener('click', function (e) {
      if (e.target === wrap) {
        markWelcomeSeen();
        closeWelcome();
      }
    });
    return wrap;
  }

  function openWelcome(force) {
    if (!force && hasSeenWelcome()) return;
    closeTour(false);
    var el = ensureWelcomeEl();
    var pct = progressPct();
    var done = completedCount();
    var pctLabel = document.getElementById('vgaWelcomePct');
    var fill = document.getElementById('vgaWelcomeFill');
    if (pctLabel) pctLabel.textContent = done + ' / ' + LESSONS.length + ' completed · ' + pct + '%';
    if (fill) fill.style.width = pct + '%';
    el.classList.add('is-open');
    document.addEventListener('keydown', onWelcomeKey);
  }

  function closeWelcome() {
    var el = document.getElementById('vgaWelcomeOverlay');
    if (el) el.classList.remove('is-open');
    document.removeEventListener('keydown', onWelcomeKey);
  }

  function onWelcomeKey(e) {
    if (e.key === 'Escape') {
      markWelcomeSeen();
      closeWelcome();
    }
  }

  /* ================= GUIDED SPOTLIGHT TOUR ENGINE ================= */
  function ensureTourEl() {
    var existing = document.getElementById('vgaTourLayer');
    if (existing) return existing;

    var layer = document.createElement('div');
    layer.id = 'vgaTourLayer';
    layer.setAttribute('aria-live', 'polite');
    layer.innerHTML =
      '<div class="vga-spotlight" id="vgaSpotlight" aria-hidden="true"></div>' +
      '<div class="vga-tooltip" id="vgaTooltip" role="dialog" aria-modal="false" aria-labelledby="vgaStepTitle">' +
        '<div class="vga-tip-top">' +
          '<div class="vga-tip-meta" id="vgaTipMeta">Lesson 01 · Step 1 of 4</div>' +
          '<button type="button" class="vga-tip-close" id="vgaTipClose" aria-label="Close guided tour">×</button>' +
        '</div>' +
        '<div class="vga-tip-bar"><div class="vga-tip-bar-fill" id="vgaTipFill"></div></div>' +
        '<h3 id="vgaStepTitle">Step Title</h3>' +
        '<p class="vga-tip-body" id="vgaStepBody"></p>' +
        '<p class="vga-tip-hint" id="vgaStepHint"></p>' +
        '<p class="vga-tip-mobile" id="vgaStepMobile"></p>' +
        '<div class="vga-tip-actions">' +
          '<button type="button" class="vga-btn-quiet" id="vgaTipSkip">Skip Lesson</button>' +
          '<div class="vga-tip-nav">' +
            '<button type="button" class="vga-btn-secondary" id="vgaTipBack">' + iconSvg('arrowLeft', 14) + '<span>Back</span></button>' +
            '<button type="button" class="vga-btn-primary" id="vgaTipNext"><span>Next</span>' + iconSvg('arrowRight', 14) + '</button>' +
          '</div>' +
        '</div>' +
      '</div>';
    document.body.appendChild(layer);

    document.getElementById('vgaTipClose').addEventListener('click', function () {
      closeTour(true);
    });
    document.getElementById('vgaTipSkip').addEventListener('click', function () {
      closeTour(true);
    });
    document.getElementById('vgaTipBack').addEventListener('click', function () {
      if (!activeLesson || activeStepIdx <= 0) return;
      activeStepIdx--;
      showCurrentStep();
    });
    document.getElementById('vgaTipNext').addEventListener('click', function () {
      if (!activeLesson) return;
      if (activeStepIdx < activeLesson.steps.length - 1) {
        activeStepIdx++;
        showCurrentStep();
      } else {
        completeActiveLesson();
      }
    });
    return layer;
  }

  function startLesson(lessonId, startStep) {
    var lesson = null;
    for (var i = 0; i < LESSONS.length; i++) {
      if (LESSONS[i].id === lessonId) { lesson = LESSONS[i]; break; }
    }
    if (!lesson) lesson = LESSONS[0];
    closeWelcome();
    closeComplete();
    activeLesson = lesson;
    activeStepIdx = Math.max(0, Math.min(startStep || 0, lesson.steps.length - 1));
    state.lastLessonId = lesson.id;
    saveState();
    tourActive = true;
    var layer = ensureTourEl();
    layer.classList.add('is-active');
    window.addEventListener('resize', schedulePosition, { passive: true });
    document.addEventListener('scroll', schedulePosition, { passive: true, capture: true });
    document.addEventListener('keydown', onTourKey);
    showCurrentStep();
  }

  function closeTour(goBackToDashboard) {
    tourActive = false;
    activeLesson = null;
    if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
    var layer = document.getElementById('vgaTourLayer');
    if (layer) layer.classList.remove('is-active');
    window.removeEventListener('resize', schedulePosition);
    document.removeEventListener('scroll', schedulePosition, { capture: true });
    document.removeEventListener('keydown', onTourKey);
    closeFloatingOverlays();
    if (goBackToDashboard) {
      openDashboard();
    }
  }

  function onTourKey(e) {
    if (!tourActive || !activeLesson) return;
    var tag = e.target && e.target.tagName ? e.target.tagName.toLowerCase() : '';
    if (tag === 'input' || tag === 'textarea' || tag === 'select' || (e.target && e.target.isContentEditable)) return;
    if (e.key === 'Escape') {
      closeTour(true);
    } else if (e.key === 'ArrowRight') {
      if (activeStepIdx < activeLesson.steps.length - 1) { activeStepIdx++; showCurrentStep(); }
      else completeActiveLesson();
    } else if (e.key === 'ArrowLeft' && activeStepIdx > 0) {
      activeStepIdx--;
      showCurrentStep();
    }
  }

  function showCurrentStep() {
    if (!activeLesson || !tourActive) return;
    var step = activeLesson.steps[activeStepIdx];
    if (!step) return;

    if (typeof step.beforeShow === 'function') {
      try { step.beforeShow(); } catch (e) {}
    }

    var meta = document.getElementById('vgaTipMeta');
    var fill = document.getElementById('vgaTipFill');
    var title = document.getElementById('vgaStepTitle');
    var body = document.getElementById('vgaStepBody');
    var hint = document.getElementById('vgaStepHint');
    var mobile = document.getElementById('vgaStepMobile');
    var backBtn = document.getElementById('vgaTipBack');
    var nextBtn = document.getElementById('vgaTipNext');

    var totalSteps = activeLesson.steps.length;
    meta.textContent = 'Lesson ' + activeLesson.num + ' · ' + activeLesson.title + ' · Step ' + (activeStepIdx + 1) + ' of ' + totalSteps;
    fill.style.width = Math.round(((activeStepIdx + 1) / totalSteps) * 100) + '%';
    title.textContent = step.title;
    body.textContent = typeof step.body === 'function' ? step.body() : step.body;

    if (step.tip) {
      hint.textContent = 'Tip: ' + step.tip;
      hint.style.display = 'block';
    } else {
      hint.style.display = 'none';
    }

    backBtn.style.display = activeStepIdx === 0 ? 'none' : 'inline-flex';
    var isLast = activeStepIdx === totalSteps - 1;
    nextBtn.innerHTML = isLast
      ? '<span>Finish Lesson</span>' + iconSvg('check', 14)
      : '<span>Next</span>' + iconSvg('arrowRight', 14);

    if (mobile) { mobile.textContent = ''; mobile.style.display = 'none'; }

    // Scroll to target after tab transition finishes painting
    setTimeout(function () {
      if (!tourActive) return;
      var el = findVisibleTarget(step.target);
      if (el) {
        try {
          el.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'center', inline: 'nearest' });
        } catch (e) {}
      } else if (step.mobileHint && mobile) {
        mobile.textContent = step.mobileHint;
        mobile.style.display = 'block';
      }
      positionSpotlightAndTooltip();
      setTimeout(positionSpotlightAndTooltip, 260);
      setTimeout(positionSpotlightAndTooltip, 550);
    }, 80);
  }

  function schedulePosition() {
    if (!tourActive || rafId) return;
    rafId = requestAnimationFrame(function () {
      rafId = null;
      positionSpotlightAndTooltip();
    });
  }

  function positionSpotlightAndTooltip() {
    if (!tourActive || !activeLesson) return;
    var step = activeLesson.steps[activeStepIdx];
    var spot = document.getElementById('vgaSpotlight');
    var tip = document.getElementById('vgaTooltip');
    if (!spot || !tip || !step) return;

    var vw = window.innerWidth;
    var vh = window.innerHeight;
    var el = findVisibleTarget(step.target);

    if (!el || vw < 700) {
      // On narrow mobile screens or when target is hidden, anchor tooltip cleanly at the bottom
      spot.classList.toggle('is-visible', !!el);
      if (el) {
        var mr = el.getBoundingClientRect();
        var mpad = 6;
        spot.style.top = Math.max(4, mr.top - mpad) + 'px';
        spot.style.left = Math.max(4, mr.left - mpad) + 'px';
        spot.style.width = Math.min(vw - 8, mr.width + mpad * 2) + 'px';
        spot.style.height = Math.min(vh - 8, mr.height + mpad * 2) + 'px';
      }
      tip.classList.add('is-sheet');
      tip.style.top = '';
      tip.style.left = '';
      return;
    }

    tip.classList.remove('is-sheet');
    var rect = el.getBoundingClientRect();
    var pad = 8;
    var top = Math.max(4, rect.top - pad);
    var left = Math.max(4, rect.left - pad);
    var width = Math.min(vw - left - 4, rect.width + pad * 2);
    var height = Math.min(vh - top - 4, rect.height + pad * 2);

    spot.classList.add('is-visible');
    spot.style.top = top + 'px';
    spot.style.left = left + 'px';
    spot.style.width = Math.max(24, width) + 'px';
    spot.style.height = Math.max(24, height) + 'px';

    var tipRect = tip.getBoundingClientRect();
    var tw = tipRect.width || 370;
    var th = tipRect.height || 240;
    var margin = 16;

    var chosenTop;
    var chosenLeft;

    if (vw - (left + width) >= tw + margin * 2 && rect.height < vh * 0.78) {
      // Place to the right
      chosenLeft = left + width + margin;
      chosenTop = Math.min(Math.max(margin, top), vh - th - margin);
    } else if (left >= tw + margin * 2 && rect.height < vh * 0.78) {
      // Place to the left
      chosenLeft = left - tw - margin;
      chosenTop = Math.min(Math.max(margin, top), vh - th - margin);
    } else if (vh - (top + height) >= th + margin * 2) {
      // Place below
      chosenTop = top + height + margin;
      chosenLeft = Math.min(Math.max(margin, left), vw - tw - margin);
    } else if (top >= th + margin * 2) {
      // Place above
      chosenTop = top - th - margin;
      chosenLeft = Math.min(Math.max(margin, left), vw - tw - margin);
    } else {
      // Target fills viewport — dock cleanly at bottom-right corner
      chosenTop = vh - th - margin;
      chosenLeft = vw - tw - margin;
    }

    tip.style.top = Math.max(margin, chosenTop) + 'px';
    tip.style.left = Math.max(margin, chosenLeft) + 'px';
  }

  /* ================= LESSON COMPLETION ================= */
  function completeActiveLesson() {
    if (!activeLesson) return;
    var finished = activeLesson;
    var alreadyAll = completedCount() === LESSONS.length;
    state.completed[finished.id] = Date.now();
    var next = null;
    var idx = LESSONS.indexOf(finished);
    if (idx >= 0 && idx < LESSONS.length - 1) next = LESSONS[idx + 1];
    state.lastLessonId = next ? next.id : finished.id;
    saveState();

    var newlyUnlocked = [];
    for (var i = 0; i < ACHIEVEMENTS.length; i++) {
      var a = ACHIEVEMENTS[i];
      if (a.lessonId === finished.id) newlyUnlocked.push(a);
      else if (a.requireAll && !alreadyAll && completedCount() === LESSONS.length) newlyUnlocked.push(a);
    }

    closeTour(false);
    renderDashboard();
    showCompleteModal(finished, next, newlyUnlocked);
  }

  function ensureCompleteEl() {
    var existing = document.getElementById('vgaCompleteOverlay');
    if (existing) return existing;
    var el = document.createElement('div');
    el.id = 'vgaCompleteOverlay';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-modal', 'true');
    el.setAttribute('aria-labelledby', 'vgaCompleteTitle');
    el.innerHTML =
      '<div class="vga-complete-card">' +
        '<div class="vga-complete-icon">' + iconSvg('check', 28) + '</div>' +
        '<div class="vga-eyebrow" id="vgaCompleteEyebrow">Lesson Complete</div>' +
        '<h2 id="vgaCompleteTitle">Great job!</h2>' +
        '<p id="vgaCompleteCopy"></p>' +
        '<div id="vgaCompleteBadges" class="vga-complete-badges"></div>' +
        '<div class="vga-progress-track"><div class="vga-progress-fill" id="vgaCompleteFill"></div></div>' +
        '<div class="vga-complete-meta vga-num" id="vgaCompleteMeta"></div>' +
        '<div class="vga-complete-actions">' +
          '<button type="button" class="vga-btn-primary" id="vgaCompleteNext"><span>Next Lesson</span>' + iconSvg('arrowRight', 15) + '</button>' +
          '<button type="button" class="vga-btn-secondary" id="vgaCompleteReplay">Replay Lesson</button>' +
          '<button type="button" class="vga-btn-quiet" id="vgaCompleteDash">Academy Dashboard</button>' +
        '</div>' +
      '</div>';
    document.body.appendChild(el);
    el.addEventListener('click', function (e) {
      if (e.target === el) { closeComplete(); openDashboard(); }
    });
    return el;
  }

  function showCompleteModal(finished, next, newlyUnlocked) {
    var el = ensureCompleteEl();
    var done = completedCount();
    var total = LESSONS.length;
    var pct = progressPct();

    document.getElementById('vgaCompleteEyebrow').textContent = 'Lesson ' + finished.num + ' Complete';
    document.getElementById('vgaCompleteTitle').textContent = finished.title + ' completed';
    document.getElementById('vgaCompleteCopy').textContent = done === total
      ? 'You finished every lesson in V-GAMEING ACADEMY. You can replay any lesson anytime from your Academy dashboard.'
      : 'Nice work! You can jump right into the next lesson or return to your Academy dashboard whenever you are ready.';
    document.getElementById('vgaCompleteFill').style.width = pct + '%';
    document.getElementById('vgaCompleteMeta').textContent = done + ' / ' + total + ' lessons · ' + pct + '% complete';

    var badgesEl = document.getElementById('vgaCompleteBadges');
    if (newlyUnlocked.length) {
      badgesEl.innerHTML = newlyUnlocked.map(function (a) {
        return '<div class="vga-complete-badge">' + iconSvg(a.icon, 18) + '<div><strong>' + esc(a.title) + '</strong><span>Academy learning badge unlocked · Does not alter V-Coins</span></div></div>';
      }).join('');
      badgesEl.style.display = 'flex';
    } else {
      badgesEl.style.display = 'none';
    }

    var nextBtn = document.getElementById('vgaCompleteNext');
    if (next) {
      nextBtn.style.display = 'inline-flex';
      nextBtn.innerHTML = '<span>Next: ' + esc(next.title) + '</span>' + iconSvg('arrowRight', 15);
      nextBtn.onclick = function () { startLesson(next.id, 0); };
    } else {
      nextBtn.style.display = 'none';
    }
    document.getElementById('vgaCompleteReplay').onclick = function () { startLesson(finished.id, 0); };
    document.getElementById('vgaCompleteDash').onclick = function () { closeComplete(); openDashboard(); };

    el.classList.add('is-open');
    document.addEventListener('keydown', onCompleteKey);
  }

  function closeComplete() {
    var el = document.getElementById('vgaCompleteOverlay');
    if (el) el.classList.remove('is-open');
    document.removeEventListener('keydown', onCompleteKey);
  }

  function onCompleteKey(e) {
    if (e.key === 'Escape') { closeComplete(); openDashboard(); }
  }

  function openDashboard() {
    closeWelcome();
    closeComplete();
    loadState();
    renderDashboard();
    goTab('academy');
  }

  /* ================= AUTH SYNC & INIT ================= */
  function startAuthWatcher() {
    if (authPollTimer) return;
    authPollTimer = setInterval(function () {
      var nowKey = getUserKey();
      if (nowKey !== lastKnownUserId) {
        loadState();
        renderDashboard();
      }
    }, 2000);
  }

  function init() {
    loadState();
    renderDashboard();
    startAuthWatcher();

    // Public API (preserving compatibility with existing openVgTutorial callers)
    window.openVgAcademy = openDashboard;
    window.openVgAcademyDashboard = openDashboard;
    window.openVgAcademyWelcome = function () { openWelcome(true); };
    window.startVgAcademyLesson = startLesson;
    window.openVgTutorial = function () { openWelcome(true); };
    window.vgRenderAcademyDashboard = renderDashboard;

    // Show cinematic Welcome Screen ONCE for brand-new visitors
    if (!hasSeenWelcome()) {
      setTimeout(function () {
        if (!hasSeenWelcome() && !tourActive && (!window.vgActiveTab || window.vgActiveTab === 'home')) {
          openWelcome(false);
        }
      }, 450);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
})();

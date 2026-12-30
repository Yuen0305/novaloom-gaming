/**
 * PLAYVAULT Platform SDK v1.0
 * Drop `<script src="/sdk/playvault-sdk.js"></script>` into any web game
 * (including RPG / Nindou-style item-collecting games!) to use unified
 * platform accounts, per-game cloud saves / item inventories, and leaderboards.
 */
(function (global) {
  function detectGameSlug() {
    var params = new URLSearchParams(window.location.search);
    if (params.get('pv_game')) return params.get('pv_game');
    var m = window.location.pathname.match(/\/(?:hosted-games|play-app)\/([^/]+)/);
    return m ? m[1] : null;
  }

  async function apiFetch(path, options) {
    var res = await fetch(path, Object.assign({ credentials: 'include' }, options || {}));
    if (!res.ok) {
      var err = await res.json().catch(function () {
        return { error: 'REQUEST_FAILED' };
      });
      throw new Error(err.error || 'REQUEST_FAILED');
    }
    return res.json();
  }

  var PlayVaultSDK = {
    version: '1.0.0',

    getGameSlug: function () {
      return detectGameSlug();
    },

    /** Returns the currently logged-in platform user, or null if guest */
    getUser: async function () {
      try {
        var res = await apiFetch('/api/sdk/me');
        return res.user || null;
      } catch (e) {
        return null;
      }
    },

    /** Loads this player's cloud save object (items, coins, level, unlocks) for this game */
    loadSave: async function (gameSlug) {
      var slug = gameSlug || detectGameSlug();
      if (!slug) throw new Error('GAME_SLUG_REQUIRED');
      var res = await apiFetch('/api/sdk/save/' + encodeURIComponent(slug));
      return res.data || {};
    },

    /** Saves JSON state (items, inventory, XP, progress) to the player's cloud profile */
    saveData: async function (data, gameSlug) {
      var slug = gameSlug || detectGameSlug();
      if (!slug) throw new Error('GAME_SLUG_REQUIRED');
      return apiFetch('/api/sdk/save/' + encodeURIComponent(slug), {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ data: data }),
      });
    },

    /** Submits a numeric score to this game's leaderboard */
    submitScore: async function (score, gameSlug) {
      var slug = gameSlug || detectGameSlug();
      if (!slug) throw new Error('GAME_SLUG_REQUIRED');
      return apiFetch('/api/sdk/leaderboard/' + encodeURIComponent(slug), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ score: Number(score) }),
      });
    },

    /** Fetches top scores for this game */
    getLeaderboard: async function (gameSlug) {
      var slug = gameSlug || detectGameSlug();
      if (!slug) throw new Error('GAME_SLUG_REQUIRED');
      var res = await apiFetch('/api/sdk/leaderboard/' + encodeURIComponent(slug));
      return res.entries || [];
    },
  };

  global.PlayVaultSDK = PlayVaultSDK;
})(window);

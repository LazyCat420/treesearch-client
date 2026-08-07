/**
 * Heady Glass Search — Frontend Application Module
 * Manages Heady Glass Blower network graph, US State Map distribution, Leaderboard, and Submissions.
 */

(function () {
  'use strict';

  // ── Glass State ──
  const glassState = {
    mode: 'strain', // 'strain' | 'glass'
    currentGlassView: 'network', // 'network' | 'map' | 'leaderboard'
    artists: [],
    networkData: null,
    visNetwork: null,
    selectedArtist: null,
    mapSummary: null,
    selectedState: ''
  };

  document.addEventListener('DOMContentLoaded', initGlassModule);

  function initGlassModule() {
    bindModeSwitchEvents();
    bindGlassEvents();
  }

  function bindModeSwitchEvents() {
    const btnStrain = document.getElementById('btn-mode-strain');
    const btnGlass = document.getElementById('btn-mode-glass');
    const strainControls = document.getElementById('strain-controls');
    const glassControls = document.getElementById('glass-controls');
    const appTitle = document.getElementById('app-title');
    const appSubtitle = document.getElementById('app-subtitle');

    if (btnStrain && btnGlass) {
      btnStrain.addEventListener('click', () => {
        glassState.mode = 'strain';
        btnStrain.classList.add('active');
        btnGlass.classList.remove('active');
        strainControls.style.display = 'block';
        glassControls.style.display = 'none';
        appTitle.innerText = 'Treesearch';
        appSubtitle.innerText = 'Strain Network Explorer';

        document.getElementById('graph-container').style.display = 'block';
        document.getElementById('glass-map-container').style.display = 'none';
        document.getElementById('glass-leaderboard-container').style.display = 'none';
        document.getElementById('graph-controls-bar').style.display = 'flex';
      });

      btnGlass.addEventListener('click', () => {
        glassState.mode = 'glass';
        btnGlass.classList.add('active');
        btnStrain.classList.remove('active');
        strainControls.style.display = 'none';
        glassControls.style.display = 'block';
        appTitle.innerText = 'Glass Search';
        appSubtitle.innerText = 'Heady Glass Blower Network';

        loadGlassData();
      });
    }
  }

  function bindGlassEvents() {
    // Glass View Tabs
    const tabs = document.querySelectorAll('.glass-tab-btn');
    tabs.forEach(tab => {
      tab.addEventListener('click', (e) => {
        tabs.forEach(t => t.classList.remove('active'));
        e.target.classList.add('active');
        const view = e.target.getAttribute('data-glass-view');
        glassState.currentGlassView = view;
        renderGlassView();
      });
    });

    // Glass Search Input
    const searchInput = document.getElementById('glass-search-input');
    if (searchInput) {
      searchInput.addEventListener('input', (e) => {
        const query = e.target.value.toLowerCase().trim();
        filterAndRenderGlassArtists(query);
      });
    }

    // State Selector
    const stateSelect = document.getElementById('glass-state-select');
    if (stateSelect) {
      stateSelect.addEventListener('change', (e) => {
        glassState.selectedState = e.target.value;
        loadGlassData();
      });
    }

    // Modal Events
    const btnOpenModal = document.getElementById('btn-open-submit-modal');
    const btnCloseModal = document.getElementById('btn-close-submit-modal');
    const btnCancelModal = document.getElementById('btn-cancel-submit');
    const btnConfirmModal = document.getElementById('btn-confirm-submit');
    const modal = document.getElementById('submit-modal');

    if (btnOpenModal && modal) {
      btnOpenModal.addEventListener('click', () => modal.style.display = 'flex');
    }
    if (btnCloseModal && modal) {
      btnCloseModal.addEventListener('click', () => modal.style.display = 'none');
    }
    if (btnCancelModal && modal) {
      btnCancelModal.addEventListener('click', () => modal.style.display = 'none');
    }
    if (btnConfirmModal && modal) {
      btnConfirmModal.addEventListener('click', submitNewBlower);
    }
  }

  async function loadGlassData() {
    try {
      showToast('Loading Heady Glass Network...');
      
      let url = '/api/glass/artists';
      if (glassState.selectedState) {
        url += `?state_code=${glassState.selectedState}`;
      }
      
      const [artResp, netResp, mapResp] = await Promise.all([
        fetch(url),
        fetch('/api/glass/network'),
        fetch('/api/glass/map')
      ]);

      const artData = await artResp.json();
      const netData = await netResp.json();
      const mapData = await mapResp.json();

      glassState.artists = artData.artists || [];
      glassState.networkData = netData;
      glassState.mapSummary = mapData;

      renderGlassView();
    } catch (err) {
      console.error('Error loading glass data:', err);
      showToast('Error loading Glass Search data', true);
    }
  }

  function renderGlassView() {
    const graphContainer = document.getElementById('graph-container');
    const mapContainer = document.getElementById('glass-map-container');
    const leaderboardContainer = document.getElementById('glass-leaderboard-container');
    const controlsBar = document.getElementById('graph-controls-bar');

    graphContainer.style.display = 'none';
    mapContainer.style.display = 'none';
    leaderboardContainer.style.display = 'none';
    controlsBar.style.display = 'none';

    if (glassState.currentGlassView === 'network') {
      graphContainer.style.display = 'block';
      controlsBar.style.display = 'flex';
      renderGlassNetworkGraph();
    } else if (glassState.currentGlassView === 'map') {
      mapContainer.style.display = 'block';
      renderGlassMap();
    } else if (glassState.currentGlassView === 'leaderboard') {
      leaderboardContainer.style.display = 'block';
      renderGlassLeaderboard();
    }
  }

  function renderGlassNetworkGraph() {
    const container = document.getElementById('graph-container');
    if (!container || !glassState.networkData) return;

    const data = {
      nodes: new vis.DataSet(glassState.networkData.nodes || []),
      edges: new vis.DataSet(glassState.networkData.edges || [])
    };

    const options = {
      nodes: {
        font: { color: '#ffffff', size: 14, face: 'Inter, sans-serif' },
        borderWidth: 2,
        shadow: true
      },
      edges: {
        smooth: { type: 'continuous' },
        font: { color: '#aaaaaa', size: 10 }
      },
      physics: {
        solver: 'forceAtlas2Based',
        forceAtlas2Based: { gravitationalConstant: -100, springLength: 180 }
      }
    };

    if (glassState.visNetwork) {
      glassState.visNetwork.destroy();
    }

    glassState.visNetwork = new vis.Network(container, data, options);
    
    glassState.visNetwork.on('click', (params) => {
      if (params.nodes.length > 0) {
        const nodeId = params.nodes[0];
        const artistNode = glassState.networkData.nodes.find(n => n.id === nodeId);
        if (artistNode && artistNode.data) {
          selectGlassArtist(artistNode.data);
        }
      }
    });

    const statsBar = document.getElementById('stats-bar');
    if (statsBar) {
      statsBar.innerHTML = `Showing <b>${glassState.artists.length}</b> Heady Glass Blowers & Collaborations`;
    }
  }

  function renderGlassMap() {
    const mapGrid = document.getElementById('map-grid');
    if (!mapGrid || !glassState.mapSummary) return;

    const US_STATES = [
      { code: 'CA', name: 'California' },
      { code: 'OR', name: 'Oregon' },
      { code: 'WA', name: 'Washington' },
      { code: 'CO', name: 'Colorado' },
      { code: 'NC', name: 'North Carolina' },
      { code: 'PA', name: 'Pennsylvania' },
      { code: 'KY', name: 'Kentucky' },
      { code: 'TX', name: 'Texas' },
      { code: 'NY', name: 'New York' },
      { code: 'FL', name: 'Florida' },
      { code: 'OH', name: 'Ohio' },
      { code: 'MI', name: 'Michigan' }
    ];

    const stateCounts = glassState.mapSummary.states || {};

    let html = '';
    US_STATES.forEach(st => {
      const count = stateCounts[st.code] || 0;
      const activeClass = glassState.selectedState === st.code ? 'active-state' : '';
      html += `
        <div class="state-card ${activeClass}" onclick="window.selectStateFilter('${st.code}')">
          <div class="state-code">${st.code}</div>
          <div class="state-name">${st.name}</div>
          <div class="state-badge">${count} Artist${count === 1 ? '' : 's'}</div>
        </div>
      `;
    });

    mapGrid.innerHTML = html;
  }

  window.selectStateFilter = function (code) {
    const select = document.getElementById('glass-state-select');
    if (select) {
      select.value = code;
      glassState.selectedState = code;
      loadGlassData();
    }
  };

  function renderGlassLeaderboard() {
    const list = document.getElementById('glass-leaderboard-list');
    if (!list) return;

    const sorted = [...glassState.artists].sort((a, b) => b.rating.overall - a.rating.overall);

    let html = '';
    sorted.forEach((artist, rank) => {
      const medal = rank === 0 ? '🥇' : (rank === 1 ? '🥈' : (rank === 2 ? '🥉' : `#${rank + 1}`));
      const stylesBadge = (artist.styles || []).slice(0, 3).map(s => `<span class="style-tag">${s}</span>`).join(' ');

      html += `
        <div class="leaderboard-row" onclick="window.openArtistDetail('${artist.id}')">
          <div class="lb-rank">${medal}</div>
          <div class="lb-info">
            <div class="lb-name">${artist.name} <span class="lb-tier tier-${artist.tier}">${artist.tier.toUpperCase()}</span></div>
            <div class="lb-meta">📍 ${artist.state_code || 'USA'} | Styles: ${stylesBadge}</div>
          </div>
          <div class="lb-score">
            ⭐ ${artist.rating.overall}
            <div class="lb-count">(${artist.rating.count} ratings)</div>
          </div>
        </div>
      `;
    });

    list.innerHTML = html || '<div class="empty-state">No artists found for selected filters</div>';
  }

  window.openArtistDetail = function (artistId) {
    const artist = glassState.artists.find(a => a.id === artistId);
    if (artist) {
      selectGlassArtist(artist);
    }
  };

  function selectGlassArtist(artist) {
    glassState.selectedArtist = artist;
    const panel = document.getElementById('glass-artist-panel');
    if (!panel) return;

    const stylesBadge = (artist.styles || []).map(s => `<span class="style-tag">${s}</span>`).join(' ');

    panel.innerHTML = `
      <div class="artist-card">
        <div class="artist-header">
          <h2>${artist.name}</h2>
          <span class="badge-tier tier-${artist.tier}">${artist.tier.toUpperCase()}</span>
        </div>

        <div class="artist-meta">
          <span>📍 State: <b>${artist.state_code || 'USA'}</b></span>
          <span>Status: <b>${artist.status.toUpperCase()}</b></span>
        </div>

        <div class="artist-rating-box">
          <div class="big-score">⭐ ${artist.rating.overall}</div>
          <div class="sub-scores">
            <div>Craftsmanship: <b>${artist.rating.craftsmanship}/5</b></div>
            <div>Function: <b>${artist.rating.function}/5</b></div>
            <div>Aesthetics: <b>${artist.rating.aesthetic}/5</b></div>
          </div>
        </div>

        <div class="artist-styles">
          <b>Styles:</b> ${stylesBadge}
        </div>

        <div class="artist-bio">
          <p>${artist.bio || 'No biography available.'}</p>
        </div>

        <div class="artist-links">
          ${artist.instagram_url ? `<a href="${artist.instagram_url}" target="_blank" class="link-btn ig-btn">📸 Instagram</a>` : ''}
          ${artist.website_url ? `<a href="${artist.website_url}" target="_blank" class="link-btn site-btn">🌐 Portfolio/Shop</a>` : ''}
        </div>

        <div class="artist-actions">
          <button class="action-btn rate-btn" onclick="window.rateGlassArtist('${artist.id}')">⭐ Rate Blower</button>
          <button class="action-btn fav-btn" onclick="window.toggleFavArtist('${artist.id}')">❤️ Favorite</button>
        </div>
      </div>
    `;
  }

  window.rateGlassArtist = async function (artistId) {
    const ratingStr = prompt('Enter craftsmanship score (1.0 to 5.0):', '5.0');
    if (!ratingStr) return;

    const rating = parseFloat(ratingStr);
    try {
      const resp = await fetch('/api/glass/rate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          artist_id: artistId,
          craftsmanship: rating,
          function: rating,
          aesthetic: rating,
          user_identifier: 'user_' + Math.random().toString(36).substring(7)
        })
      });
      const res = await resp.json();
      if (res.success) {
        showToast('⭐ Rating submitted successfully!');
        loadGlassData();
      }
    } catch (e) {
      showToast('Failed to submit rating', true);
    }
  };

  window.toggleFavArtist = async function (artistId) {
    try {
      const resp = await fetch('/api/glass/favorite', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          artist_id: artistId,
          user_identifier: 'local_user'
        })
      });
      const res = await resp.json();
      if (res.favorited) {
        showToast('❤️ Added artist to favorites!');
      } else {
        showToast('Removed artist from favorites.');
      }
    } catch (e) {
      showToast('Error toggling favorite', true);
    }
  };

  async function submitNewBlower() {
    const name = document.getElementById('sub-name').value.trim();
    const state = document.getElementById('sub-state').value.trim();
    const link = document.getElementById('sub-link').value.trim();
    const sourcesStr = document.getElementById('sub-sources').value.trim();

    if (!name) {
      showToast('Artist name is required', true);
      return;
    }

    try {
      const resp = await fetch('/api/glass/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name,
          location_state: state,
          instagram_or_site: link,
          source_urls: sourcesStr ? sourcesStr.split(',') : []
        })
      });

      const res = await resp.json();
      if (res.success) {
        if (res.crawling) {
          showToast('➕ Submitted! Scraper analyzing link for artists & collabs...');
          setTimeout(() => { loadGlassData(); }, 5000);
        } else {
          showToast('➕ Submitted artist to network!');
        }
        document.getElementById('submit-modal').style.display = 'none';
        document.getElementById('sub-name').value = '';
        document.getElementById('sub-state').value = '';
        document.getElementById('sub-link').value = '';
        document.getElementById('sub-sources').value = '';
        loadGlassData();
      }
    } catch (err) {
      showToast('Error submitting artist', true);
    }
  }

  function filterAndRenderGlassArtists(query) {
    if (!query) {
      renderGlassView();
      return;
    }
    const filtered = glassState.artists.filter(a =>
      a.name.toLowerCase().includes(query) ||
      (a.bio && a.bio.toLowerCase().includes(query)) ||
      (a.styles && a.styles.some(s => s.toLowerCase().includes(query)))
    );
    glassState.artists = filtered;
    renderGlassView();
  }

  function showToast(msg, isError = false) {
    const toast = document.getElementById('toast');
    if (!toast) return;
    toast.innerText = msg;
    toast.style.background = isError ? '#f44336' : '#2196f3';
    toast.style.display = 'block';
    setTimeout(() => {
      toast.style.display = 'none';
    }, 3000);
  }
})();

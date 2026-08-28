// app.js
// Startup Ecosystem Explorer
// Frontend JavaScript

const API_BASE =
  window.API_BASE || 'https://startup-graph-backend.onrender.com/api';

let network = null;
let allNodesDataSet = null;
let allEdgesDataSet = null;


// =====================================================
// API STATUS
// =====================================================

async function checkHealth() {
  const el = document.getElementById('apiStatus');

  if (!el) return;

  try {
    const res = await fetch(`${API_BASE}/health`);

    if (!res.ok) {
      throw new Error('bad status');
    }

    el.textContent = 'CognoDB: connected';
    el.className = 'api-status ok';

  } catch (err) {

    el.textContent = 'CognoDB: unreachable';
    el.className = 'api-status err';
  }
}


// =====================================================
// NODE COLORS
// =====================================================

const NODE_COLORS = {
  Person: {
    background: '#cc9a4a',
    border: '#a97e37'
  },

  Company: {
    background: '#3a4152',
    border: '#2c303a'
  }
};


// =====================================================
// CONVERT BACKEND NODES
// =====================================================

function toVisNodes(nodes) {

  return nodes.map((n) => ({

    id: n.id,

    label: n.name,

    title:
      n.type === 'Person'
        ? (n.title || n.role || '')
        : `${n.sector || ''} · ${n.stage || ''}`,

    shape:
      n.type === 'Person'
        ? 'dot'
        : 'box',

    color:
      NODE_COLORS[n.type] ||
      NODE_COLORS.Company,

    font: {
      color: '#e9e7e1',
      size: 12
    },

    borderWidth: 1.5,

    size:
      n.type === 'Person'
        ? 14
        : undefined,

    // Keep original backend object
    _raw: n
  }));
}


// =====================================================
// CONVERT BACKEND EDGES
// =====================================================

function toVisEdges(edges) {

  return edges.map((e) => ({

    id: e.id,

    from: e.start,

    to: e.end,

    label:
      String(e.type || '')
        .replace(/_/g, ' ')
        .toLowerCase(),

    arrows: 'to',

    color: {
      color: '#3a3f4c',
      highlight: '#cc9a4a'
    },

    font: {
      color: '#6d7180',
      size: 9,
      strokeWidth: 0,
      align: 'middle'
    },

    smooth: {
      type: 'continuous'
    }
  }));
}


// =====================================================
// LOAD GRAPH
// =====================================================

async function loadGraph() {

  const container =
    document.getElementById('graphContainer');

  if (!container) {
    console.error('graphContainer not found');
    return;
  }

  try {

    const res =
      await fetch(
        `${API_BASE}/graph?limit=80`
      );

    if (!res.ok) {
      throw new Error(
        'graph request failed'
      );
    }

    const data =
      await res.json();

    console.log(
      'GRAPH DATA:',
      data
    );


    // -------------------------------------------------
    // NO DATA
    // -------------------------------------------------

    if (
      !data.nodes ||
      data.nodes.length === 0
    ) {

      container.innerHTML =
        '<div class="state-message">' +
        'No data yet. Run the seed script.' +
        '</div>';

      return;
    }


    // -------------------------------------------------
    // CLEAR OLD GRAPH
    // -------------------------------------------------

    container.innerHTML = '';


    // -------------------------------------------------
    // GRAPH WRAPPER
    // -------------------------------------------------

    const canvas =
      document.createElement('div');

    canvas.id = 'visGraphCanvas';

    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.position = 'relative';
    canvas.style.pointerEvents = 'auto';
    canvas.style.cursor = 'pointer';

    container.appendChild(canvas);


    // -------------------------------------------------
    // DATASETS
    // -------------------------------------------------

    allNodesDataSet =
      new vis.DataSet(
        toVisNodes(data.nodes)
      );

    allEdgesDataSet =
      new vis.DataSet(
        toVisEdges(data.edges)
      );


    // -------------------------------------------------
    // CREATE VIS NETWORK
    // -------------------------------------------------

    network =
      new vis.Network(

        canvas,

        {
          nodes: allNodesDataSet,
          edges: allEdgesDataSet
        },

        {

          physics: {

            enabled: true,

            stabilization: {
              enabled: true,
              iterations: 1000,
              updateInterval: 100
            },

            barnesHut: {
              gravitationalConstant: -3000,
              centralGravity: 0.2,
              springLength: 120,
              springConstant: 0.04,
              damping: 0.09
            }
          },


          // -------------------------------------------------
          // INTERACTION
          // -------------------------------------------------

          interaction: {

            hover: true,

            hoverConnectedEdges: true,

            selectable: true,

            selectConnectedEdges: false,

            multiselect: false,

            dragView: true,

            dragNodes: true,

            zoomView: true,

            zoomSpeed: 1,

            navigationButtons: false,

            tooltipDelay: 100
          },


          // -------------------------------------------------
          // NODE SETTINGS
          // -------------------------------------------------

          nodes: {

            physics: true,

            borderWidth: 2,

            chosen: {

              node: function(values) {

                values.borderColor =
                  '#ffffff';

                values.borderWidth = 4;
              }
            }
          },


          // -------------------------------------------------
          // EDGE SETTINGS
          // -------------------------------------------------

          edges: {

            width: 1,

            selectionWidth: 2,

            hoverWidth: 2
          }
        }
      );


    console.log(
      'VIS NETWORK CREATED'
    );


    // =====================================================
    // OPEN CLICKED NODE
    // =====================================================

    function openClickedNode(nodeId) {

      if (
        nodeId === undefined ||
        nodeId === null
      ) {
        return;
      }


      const node =
        allNodesDataSet.get(nodeId);


      if (!node) {

        console.error(
          'Node data not found:',
          nodeId
        );

        return;
      }


      const raw =
        node._raw || node;


      console.log(
        'OPENING NODE:',
        raw
      );


      openDetail(raw);
    }


    // =====================================================
    // METHOD 1
    // VIS-NETWORK CLICK
    // =====================================================

    network.on(
      'click',
      function(params) {

        console.log(
          'VIS CLICK:',
          params
        );


        let nodeId = null;


        if (
          params.nodes &&
          params.nodes.length > 0
        ) {

          nodeId =
            params.nodes[0];
        }


        // Extra coordinate fallback

        if (
          nodeId === null &&
          params.pointer &&
          params.pointer.DOM
        ) {

          nodeId =
            network.getNodeAt(
              params.pointer.DOM
            );
        }


        if (
          nodeId !== null &&
          nodeId !== undefined
        ) {

          openClickedNode(
            nodeId
          );
        }
      }
    );


    // =====================================================
    // METHOD 2
    // SELECT NODE
    // =====================================================

    network.on(
      'selectNode',
      function(params) {

        console.log(
          'SELECT NODE:',
          params
        );


        if (
          params.nodes &&
          params.nodes.length > 0
        ) {

          openClickedNode(
            params.nodes[0]
          );
        }
      }
    );


    // =====================================================
    // METHOD 3
    // DIRECT CANVAS CLICK
    // =====================================================

    function checkDirectCanvasClick(event) {

      if (!network) {
        return;
      }


      const rect =
        canvas.getBoundingClientRect();


      const x =
        event.clientX -
        rect.left;


      const y =
        event.clientY -
        rect.top;


      if (
        x < 0 ||
        y < 0 ||
        x > rect.width ||
        y > rect.height
      ) {
        return;
      }


      const nodeId =
        network.getNodeAt({
          x: x,
          y: y
        });


      console.log(
        'DIRECT GRAPH CLICK:',
        {
          x,
          y,
          nodeId
        }
      );


      if (
        nodeId !== undefined &&
        nodeId !== null
      ) {

        openClickedNode(
          nodeId
        );
      }
    }


    // Capture phase
    canvas.addEventListener(
      'click',
      checkDirectCanvasClick,
      true
    );


    canvas.addEventListener(
      'pointerup',
      function(event) {

        if (
          event.button !== 0
        ) {
          return;
        }

        checkDirectCanvasClick(
          event
        );
      },
      true
    );


    // =====================================================
    // METHOD 4
    // DOCUMENT LEVEL FALLBACK
    //
    // This is the important fix.
    // Even if another invisible element is covering
    // the graph, document capture still receives the click.
    // =====================================================

    if (
      !document.__startupGraphClickInstalled
    ) {

      document.__startupGraphClickInstalled =
        true;


      document.addEventListener(
        'click',
        function(event) {

          if (!network) {
            return;
          }


          const graph =
            document.getElementById(
              'graphContainer'
            );


          if (!graph) {
            return;
          }


          const rect =
            graph.getBoundingClientRect();


          const insideGraph =
            event.clientX >= rect.left &&
            event.clientX <= rect.right &&
            event.clientY >= rect.top &&
            event.clientY <= rect.bottom;


          if (!insideGraph) {
            return;
          }


          const x =
            event.clientX -
            rect.left;


          const y =
            event.clientY -
            rect.top;


          // graphContainer may contain borders/padding.
          // Try the actual vis canvas first.

          const visCanvas =
            document.getElementById(
              'visGraphCanvas'
            );


          if (!visCanvas) {
            return;
          }


          const canvasRect =
            visCanvas.getBoundingClientRect();


          const canvasX =
            event.clientX -
            canvasRect.left;


          const canvasY =
            event.clientY -
            canvasRect.top;


          if (
            canvasX < 0 ||
            canvasY < 0 ||
            canvasX > canvasRect.width ||
            canvasY > canvasRect.height
          ) {
            return;
          }


          const nodeId =
            network.getNodeAt({
              x: canvasX,
              y: canvasY
            });


          console.log(
            'DOCUMENT CLICK FALLBACK:',
            {
              x,
              y,
              canvasX,
              canvasY,
              nodeId
            }
          );


          if (
            nodeId !== undefined &&
            nodeId !== null
          ) {

            openClickedNode(
              nodeId
            );
          }

        },

        true
      );
    }


    // =====================================================
    // HOVER
    // =====================================================

    network.on(
      'hoverNode',
      function(params) {

        console.log(
          'HOVER NODE:',
          params.node
        );
      }
    );


    // =====================================================
    // GRAPH DRAWN
    // =====================================================

    network.once(
      'afterDrawing',
      function() {

        console.log(
          'GRAPH DRAWN SUCCESSFULLY'
        );


        // Make every canvas inside graph clickable

        const canvases =
          canvas.querySelectorAll(
            'canvas'
          );


        canvases.forEach(
          function(c) {

            c.style.pointerEvents =
              'auto';

            c.style.cursor =
              'pointer';
          }
        );
      }
    );


  } catch (err) {

    console.error(
      'GRAPH LOADING ERROR:',
      err
    );


    container.innerHTML =
      `<div class="state-message">
        Could not load the graph.
        Is the backend running and CognoDB reachable?
        <br>
        <span style="color:var(--red)">
          ${escapeHtml(err.message)}
        </span>
      </div>`;
  }
}


// =====================================================
// SEARCH
// =====================================================

const searchInput =
  document.getElementById(
    'searchInput'
  );

const searchResults =
  document.getElementById(
    'searchResults'
  );

let searchDebounce = null;


if (searchInput) {

  searchInput.addEventListener(
    'input',
    function() {

      clearTimeout(
        searchDebounce
      );


      const term =
        searchInput.value.trim();


      if (!term) {

        if (searchResults) {

          searchResults.classList.add(
            'hidden'
          );
        }

        return;
      }


      searchDebounce =
        setTimeout(
          function() {
            runSearch(term);
          },
          220
        );
    }
  );
}


document.addEventListener(
  'click',
  function(e) {

    if (
      searchResults &&
      !searchResults.contains(
        e.target
      ) &&
      e.target !== searchInput
    ) {

      searchResults.classList.add(
        'hidden'
      );
    }
  }
);


// =====================================================
// SEARCH API
// =====================================================

async function runSearch(term) {

  if (!searchResults) {
    return;
  }


  try {

    const res =
      await fetch(
        `${API_BASE}/search?q=${encodeURIComponent(term)}`
      );


    const data =
      await res.json();


    if (
      !data.results ||
      data.results.length === 0
    ) {

      searchResults.innerHTML =
        '<div class="search-result-item">' +
        'No matches' +
        '</div>';

    } else {

      searchResults.innerHTML =
        data.results
          .map(
            function(r) {

              return `
                <div
                  class="search-result-item"
                  data-name="${escapeHtml(r.name)}"
                  data-type="${escapeHtml(r.type)}"
                >
                  <span>
                    ${escapeHtml(r.name)}
                  </span>

                  <span class="result-type">
                    ${escapeHtml(r.type)}
                  </span>
                </div>
              `;
            }
          )
          .join('');


      searchResults
        .querySelectorAll(
          '.search-result-item[data-name]'
        )
        .forEach(
          function(el) {

            el.addEventListener(
              'click',
              function() {

                searchResults.classList.add(
                  'hidden'
                );


                searchInput.value =
                  el.dataset.name;


                openDetail({
                  name:
                    el.dataset.name,

                  type:
                    el.dataset.type
                });
              }
            );
          }
        );
    }


    searchResults.classList.remove(
      'hidden'
    );


  } catch (err) {

    searchResults.innerHTML =
      `<div class="search-result-item">
        Search failed:
        ${escapeHtml(err.message)}
      </div>`;


    searchResults.classList.remove(
      'hidden'
    );
  }
}


// =====================================================
// DETAIL TABS
// =====================================================

function switchTab(tabName) {

  document
    .querySelectorAll(
      '.tab-btn'
    )
    .forEach(
      function(btn) {

        btn.classList.toggle(
          'active',
          btn.dataset.tab === tabName
        );
      }
    );


  document
    .querySelectorAll(
      '.tab-content'
    )
    .forEach(
      function(content) {

        content.classList.toggle(
          'active',
          content.id ===
            `tab-${tabName}`
        );
      }
    );
}


document
  .querySelectorAll(
    '.tab-btn'
  )
  .forEach(
    function(btn) {

      btn.addEventListener(
        'click',
        function() {

          switchTab(
            btn.dataset.tab
          );
        }
      );
    }
  );


// =====================================================
// OPEN DETAIL
// =====================================================

async function openDetail(node) {

  if (!node) {
    return;
  }


  console.log(
    'openDetail called:',
    node
  );


  switchTab('detail');


  const empty =
    document.getElementById(
      'detailEmpty'
    );

  const content =
    document.getElementById(
      'detailContent'
    );


  if (!empty || !content) {

    console.error(
      'Detail elements not found'
    );

    return;
  }


  empty.classList.add(
    'hidden'
  );


  content.classList.remove(
    'hidden'
  );


  content.innerHTML =
    '<div class="state-message" ' +
    'style="position:static;padding:20px 0;">' +
    'Loading…' +
    '</div>';


  try {

    if (
      node.type === 'Person'
    ) {

      const res =
        await fetch(
          `${API_BASE}/person/${encodeURIComponent(node.name)}`
        );


      const data =
        await res.json();


      if (!res.ok) {

        throw new Error(
          data.error ||
          'not found'
        );
      }


      renderPersonDetail(
        data
      );


    } else {

      const res =
        await fetch(
          `${API_BASE}/company/${encodeURIComponent(node.name)}`
        );


      const data =
        await res.json();


      if (!res.ok) {

        throw new Error(
          data.error ||
          'not found'
        );
      }


      renderCompanyDetail(
        data
      );
    }


  } catch (err) {

    console.error(
      'Detail loading error:',
      err
    );


    content.innerHTML =
      `<div class="error-message">
        Could not load details:
        ${escapeHtml(err.message)}
      </div>`;
  }
}


// =====================================================
// PERSON DETAIL
// =====================================================

function renderPersonDetail(data) {

  const content =
    document.getElementById(
      'detailContent'
    );


  const companies =
    Array.isArray(data.companies)
      ? data.companies
      : [];


  const rows =
    companies
      .map(
        function(c) {

          return `
            <li>
              <span>
                ${escapeHtml(
                  c.company.name
                )}

                <div class="sub">
                  ${escapeHtml(
                    String(
                      c.relationship.type || ''
                    ).replace(
                      /_/g,
                      ' '
                    )
                  )}

                  ${
                    c.relationship.round
                      ? ' · ' +
                        escapeHtml(
                          c.relationship.round
                        )
                      : ''
                  }
                </div>
              </span>
            </li>
          `;
        }
      )
      .join('');


  content.innerHTML = `

    <span class="detail-tag">
      Person
    </span>

    <h3 class="detail-title">
      ${escapeHtml(
        data.person.name
      )}
    </h3>

    <p class="detail-subtitle">
      ${escapeHtml(
        data.person.title ||
        data.person.role ||
        ''
      )}
    </p>

    <ul class="detail-list">
      ${
        rows ||
        '<li>No connections on record.</li>'
      }
    </ul>

  `;
}


// =====================================================
// COMPANY DETAIL
// =====================================================

function renderCompanyDetail(data) {

  const content =
    document.getElementById(
      'detailContent'
    );


  const founderList =
    Array.isArray(data.founders)
      ? data.founders
      : [];


  const investorList =
    Array.isArray(data.investors)
      ? data.investors
      : [];


  const boardList =
    Array.isArray(data.boardMembers)
      ? data.boardMembers
      : [];


  const founders =
    founderList
      .map(
        function(f) {

          return `
            <li>
              <span>
                ${escapeHtml(f)}

                <div class="sub">
                  Founder
                </div>
              </span>
            </li>
          `;
        }
      )
      .join('');


  const investors =
    investorList
      .map(
        function(i) {

          return `
            <li>
              <span>
                ${escapeHtml(i.name)}

                <div class="sub">

                  ${escapeHtml(
                    i.round || ''
                  )}

                  ${
                    i.amount
                      ? ' · $' +
                        Number(
                          i.amount
                        ).toLocaleString()
                      : ''
                  }

                </div>
              </span>
            </li>
          `;
        }
      )
      .join('');


  const board =
    boardList
      .map(
        function(b) {

          return `
            <li>
              <span>
                ${escapeHtml(b)}

                <div class="sub">
                  Board member
                </div>
              </span>
            </li>
          `;
        }
      )
      .join('');


  content.innerHTML = `

    <span class="detail-tag">
      Company
    </span>

    <h3 class="detail-title">
      ${escapeHtml(
        data.company.name
      )}
    </h3>

    <p class="detail-subtitle">

      ${escapeHtml(
        data.company.sector || ''
      )}

      ·

      ${escapeHtml(
        data.company.stage || ''
      )}

      · founded

      ${escapeHtml(
        String(
          data.company.founded || ''
        )
      )}

    </p>


    ${
      founders
        ? `
          <div
            class="sub"
            style="margin-bottom:4px;"
          >
            Founders
          </div>

          <ul class="detail-list">
            ${founders}
          </ul>
        `
        : ''
    }


    ${
      investors
        ? `
          <div
            class="sub"
            style="margin:12px 0 4px;"
          >
            Investors
          </div>

          <ul class="detail-list">
            ${investors}
          </ul>
        `
        : ''
    }


    ${
      board
        ? `
          <div
            class="sub"
            style="margin:12px 0 4px;"
          >
            Board
          </div>

          <ul class="detail-list">
            ${board}
          </ul>
        `
        : ''
    }

  `;
}


// =====================================================
// PATH FINDER
// =====================================================

const pathBtn =
  document.getElementById(
    'pathBtn'
  );


if (pathBtn) {

  pathBtn.addEventListener(
    'click',
    async function() {

      const from =
        document
          .getElementById(
            'pathFrom'
          )
          .value
          .trim();


      const to =
        document
          .getElementById(
            'pathTo'
          )
          .value
          .trim();


      const resultEl =
        document.getElementById(
          'pathResult'
        );


      if (!from || !to) {

        resultEl.innerHTML =
          '<div class="error-message">' +
          'Enter both a start and end person.' +
          '</div>';

        return;
      }


      resultEl.innerHTML =
        '<div class="state-message" ' +
        'style="position:static;padding:12px 0;">' +
        'Searching…' +
        '</div>';


      try {

        const res =
          await fetch(
            `${API_BASE}/path?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`
          );


        const data =
          await res.json();


        if (!res.ok) {

          throw new Error(
            data.error ||
            'request failed'
          );
        }


        if (!data.found) {

          resultEl.innerHTML =
            '<div class="state-message" ' +
            'style="position:static;padding:12px 0;">' +
            'No connection found within 6 hops.' +
            '</div>';

          return;
        }


        resultEl.innerHTML =
          `<div class="sub" style="margin-bottom:6px;">
            ${data.hops}
            hop${data.hops === 1 ? '' : 's'}
          </div>` +

          data.segments
            .map(
              function(seg) {

                return `
                  <div class="path-hop">

                    <span class="path-node">
                      ${escapeHtml(
                        seg.start.name
                      )}
                    </span>

                    <span class="path-rel">
                      ${escapeHtml(
                        String(
                          seg.relationship.type || ''
                        ).replace(
                          /_/g,
                          ' '
                        )
                      )}
                      →
                    </span>

                    <span class="path-node">
                      ${escapeHtml(
                        seg.end.name
                      )}
                    </span>

                  </div>
                `;
              }
            )
            .join('');


      } catch (err) {

        resultEl.innerHTML =
          `<div class="error-message">
            ${escapeHtml(
              err.message
            )}
          </div>`;
      }
    }
  );
}


// =====================================================
// CO-INVESTOR FINDER
// =====================================================

const coinvestBtn =
  document.getElementById(
    'coinvestBtn'
  );


if (coinvestBtn) {

  coinvestBtn.addEventListener(
    'click',
    async function() {

      const investor =
        document
          .getElementById(
            'coinvestInput'
          )
          .value
          .trim();


      const resultEl =
        document.getElementById(
          'coinvestResult'
        );


      if (!investor) {

        resultEl.innerHTML =
          '<div class="error-message">' +
          'Enter an investor name.' +
          '</div>';

        return;
      }


      resultEl.innerHTML =
        '<div class="state-message" ' +
        'style="position:static;padding:12px 0;">' +
        'Searching…' +
        '</div>';


      try {

        const res =
          await fetch(
            `${API_BASE}/co-investors?investor=${encodeURIComponent(investor)}`
          );


        const data =
          await res.json();


        if (!res.ok) {

          throw new Error(
            data.error ||
            'request failed'
          );
        }


        if (
          !data.results ||
          data.results.length === 0
        ) {

          resultEl.innerHTML =
            '<div class="state-message" ' +
            'style="position:static;padding:12px 0;">' +
            'No candidates found — try a different investor name.' +
            '</div>';

          return;
        }


        resultEl.innerHTML =
          data.results
            .map(
              function(r) {

                return `
                  <div class="coinvest-row">

                    <div class="coinvest-name">
                      ${escapeHtml(
                        r.candidate
                      )}
                    </div>

                    <div class="coinvest-shared">
                      Shares:

                      ${
                        Array.isArray(
                          r.sharedCompanies
                        )
                          ? r.sharedCompanies
                              .map(
                                escapeHtml
                              )
                              .join(', ')
                          : ''
                      }

                    </div>

                  </div>
                `;
              }
            )
            .join('');


      } catch (err) {

        resultEl.innerHTML =
          `<div class="error-message">
            ${escapeHtml(
              err.message
            )}
          </div>`;
      }
    }
  );
}


// =====================================================
// ESCAPE HTML
// =====================================================

function escapeHtml(str) {

  return String(
    str ?? ''
  ).replace(
    /[&<>"']/g,

    function(c) {

      return {
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;'
      }[c];
    }
  );
}


// =====================================================
// INIT
// =====================================================

checkHealth();

loadGraph();
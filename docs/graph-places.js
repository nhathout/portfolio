// "Where I've lived": a dotted map and a wire with one stop per place. A packet
// travels from stop to stop; it can be dragged along the wire, stepped, or left to
// run. The words for every stop are in index.html. graph.js runs this file.
(() => {
    'use strict';

    // Land in half-degree squares on a Mercator grid, 644 across from 170 W. Each row is
    // a list of runs: a base-36 length, then W water, L land, or a country (U United
    // States, G Germany, T Türkiye, N Netherlands, C China, D Denmark).
    // Made from Natural Earth (public domain) by way of the world-atlas package.
    const LAND = [
        'hwL|qLUh5L|qL3Uh3L|pW3UW2U20WtLfW7L7WyLW3L12W1bL3W2L3W5LpWL1uWL4W3L1eW7LjWcL3W9LW8LW2nLW15L|mWdU1xWsLfW8L7W10LW3LtW2L4W1bLW4L3W5L2hWL2W2LWLW2LW2L1dW7L',
        'jWbL3WiLW2nLW15L|kWfU21W2L4WjLfW7L7WzLW5LsW5LW1aLW5L3W5L2fW2LW4LWLW2LW3L23WaL4WfLWLW3tL|jWiUWUW2U16WLvWjLcW9L7WiLWeL2W5LtW5LW19L3WL2rWLW2LW5LW5L20WbL3',
        'WiLW3tL|hWrU14W2LnW4L3WlLaWaLaWfLWiLuWL2W1gL2W3L2lW2LW3LWbL1jW2LfWbL3WhLW3uL|fWyU4WUqWL2W3LkWwL9W8LaW2LWeL3WfLWLW2LpW4LW1eLWaL2aWL2WLW3LWbL1nW3LeWbL3W',
        '4cL|fW14UnW2L3W3L4WLfWwLaW8LiW4L2W2L3WkLpW5L4W1jL2cWL3WLWfL1nW3LdWbL2W4dL|eW17UjW3LW7L3WL3W3L9WtLW2L5W2L4W6LeW3L7W2L5WiLWLoW6LWLW1iL2cWL2WjLW2LW3L1hW5',
        'LaWbL2W4dL|eW18U4L9WL2W3L2W8L2W3L2W5L8WqLWL9W2L2WL2W5LdW6L8WL2WgLtW5LW1iL2dW3LWoL1kW8L7WaL2W4dL|eW18U4L8W2LW4LWaL2WL2W6L8WjLW7LWLWL5W4L6W7L9W6LaWL2WiL',
        'qW3L3W1hL2cW5LWqLuW2LmW8L7W9L3W4cL|dW19U5L5W6L2WrL9WeLW9L7W5L3WLW5L3WL7W8L5WL2WL3WiLvW1gL2cW11LqW3LlW9L6W9L3W3LW48L|cW1aU7L3W6LWtL9WcL5W6L5W7L4W7L2W2L',
        '7W7L5WL5WgLyW1fL2aWL3W12LoW3LmWaL5W8L9W46L|aL1cU9fLhWxLW9LW4LcW4L7W6L2W2L|8L1eU9fLiWuL3W7L3W2LfW3L8W3L5W2L|7L1fU9fLjWbL4WeL3W3L7W2LfW3L9W2L5W2L|7L1fU9',
        'fLlWaL4WaL5W3L11W2L6WL|8L1eU9gLlW9L5W7L1aW3L|aL1cU9hLlW8L5W6L1bW4L4WL|bL1bU9iLlW7L3W7L1cW4L4WL|cL1aU9iLmW6L2W6L1dW4L6W2L|cL1aU9hLnW6L2W6L1dW3L|dL19U9h',
        'LoW5L3W4L1dW4L|hL15U9gL7WLhW6L2W4L1dW4L|fL17U9gL7W2LfW7L1dW2L3W4L|cLU4LUL13U9hL7W3LdW7L1dW3LW3L|9L3U4L2UL13U9hL8W4LaW3L3WL1gW5L|9L3U5L15U9iL8W7L4W4L4W',
        'L|6L1gU9iL9WdL|5L1hU9iLaWbL|4L1iU9iL9WbL|6L1gU9hLaWbL|7L1fU9iL9WbL|7W1fU30L2W6LaWmLuW2LWjLzWjL1fWkL7WkL3W3L5W67L|7W9U2W14U2zL2W8L9W6LWgLWLrWL3WjLxWL2W',
        'hL1fWjL7WlL3W5L2W68L|9W2U2W2U3W14U2zL2W9L8W7L2WgLrWoL10WfL1fWlL6WlL4W6eL|iW14U2yL3WaL8W2L6WhLqWnL12WdL1fWmL5WoL4W6cL|iW14U2xL4W6LW3LhWgLsWlL11WcL1gWmL',
        '5WpL4W6cL|iW14U2uL6W7L2W4LgWgLqWmL10W2LW9L1hWmL4WsLW6dL|iW14U2uL6W2LW3L4W3LiW5LW8LqWmL14W5L1kWLWiL5W77L|UeW17U2sLbW2LcWL2WLaW6LW7LrWkL17W2L1iWmL6W77L|',
        '2U9WU2W18U2tLaWLeWLcW7L2W4LsWkL2qWmL4W7aL|bW1bU2sL14W7L3W2LtWiL2pW2LWkL6W79L|aW1cU2pLiW3LmWL2W5L3WLtWhL2qWmL6W7aL|aW1cU2pLhW3LaWLfW6L3WLsWhL2oWoL6W7aL',
        '|9W1dU2pLhW2L6WL3W4L3W2LaW4LxWgL2nWoL8W79L|9W1dU2oLpW2L3WbLbW2LxWfL1xWLoWpL8W79L|8W1eU2nLqW2L3WcL19WfL1yWLnW2LWmL8W79L|8W1eU2nLwWcLcW2LuWeL2nWoL9W79L|',
        '8WwUWhU2mLxWcL19WdL2nWoL9W79L|aWsU2WiU2mLwWeL19WcL2qWlL9W79L|aWqU2W5U4WbU2lLxWhL17W2LW8L2nWoL9W79L|aW2UWnUW6U6WUW7U2lLxWhL1bW6L2oWpL8W79L|7WU2WpU2W8U2',
        'WUW9U2lLyWfL3WL6WL13W4L2bWLcWqL9W7L5W6vL|5W4U2W4UWjU2W6U2WU6WaU2hLyWgL9WL13W4L2bWLdWqL2WL3WLW4LbW6sL|7WU4W2U2WiU2W4U4WUcW3U2WU2fLzWgL9W2L14WL2pWLWqL8W',
        'LbW6uL|gWhU5W2UlW2U5L2U28LzWgL8W3L3vWqLjW6qL3W3L|gWgU4W2UnW3U3L3U28LyWhL8W3L3uWqLcW6nL4W2LW2L7WL|gWgUvW2UL5U27LyWiL7W4L3cWLiW9LWfLaW6mLiWL|gW2U3WUWaUv',
        'W2UW2UWU28LwWhLW2L5W5L3cWLhW8L3WdLaWLW6lL|pW7UxW2UW5U26LW2LtWkL4W7L3bWLhW7L4WbLdW6lL|pW7U2W2UuW2UWUW2U29LuWjLWLW9L34WL2W4LiW5L6WaLbW2L2W6iL|pW6U2W2UwW',
        '7U28LvWuL33WL2W4LkW3L7WaLgW6gL|pW4U3WUyW3UWUWU29LvWuL35W3LvWaL4WLbW6gL|pW3U3W5UwWU2WUW2U28LpWL5WvL30WLWLW7LoWD3W9L3W2L5W2L4W6fL|nW4U4W3UyW2UWUW2U28LwW',
        'tL33WLW7LnW2D3W9L3WL6W3L3W6eL|nW4U4W2U13WUW2U27LW4LrWuL34W7LlW4D4W8L3WL6W4LW6eL|mW3U19W2U3WU2fLoWsLWL33W7LmW4D4W8L9W6jL|kW3U7WU13WU5W2U2eLhWL5WtL35W5L',
        'mW6D4W6LaW6iL|jW4U1eWUWUW2U2eLgW2L4WuL34W5LmW5D4W7LaW6iL|hWUW3U1fW2UW4U2eLfWL4WxL33W6LkW4D4WDW3LdW6gL|fW4U1iW2U2W3U2hLhWxL30WLW8LjW4D2W3DW3LdW6fL|fWU2',
        'WU1jW6UW2hLfWyL2yWL4W7LkW2DW5DhW6eL|dW2U1nW2U2W2U2nL8W13L2tW5L2W7LkW2D4WDiW6dL4WL|bW2U1pWU5W2oL5W17L2rW6L4W4LkW3G2W2DbW2L3W6eL5WL|aWU3WU1sW2oL6W18L2qW',
        '6L4W6LjW2G6WG6W4L2W6jL|29W2mL7W17L2nW8L5W7LiW4G2W3G4W6qLWL2W3L5WL|6WU1vW2L4W2LW2lL6W13LW4L2mW7L7W6LiWaG6tLW2LW4L4WL|6WU1vW2L4W2LW2lL6W11L2W4LWL2lW8L6W',
        '6LdWN2GWcG6uLW5L4WL|3W2U1yWL5W2nL6W11LW8L2lW7L3WaLaW3NfG5xL7CyLW2L|2WU21WL5W2lLW2L4W1aL2lW7L3W9LaW4NeG5xLaCvL2W3L|24WL5WLW2kL6W1aL2lW7L4WbL6W5NfG5vLcC',
        'vLW3L|2bW2LW2jL6W1aL2jW7L5WbL6W5NfG5wLcCtLW3L|2bW3LW2iL6W19L2kW5L6WcL5W5NgG5wLcCxL|2cW2nL3W19L2lW3L7WcL6W4NhG5wLcCtL2W3L|2dW2mL2W19LW2L2wW8L6WNWL2NiG5',
        'uLeCsL2W3L|2dW2lLWLW16L3W2L2wWbL2W7LiG5uLeCrL3W3L|2fW3rL4W2L2vW6LW3L2W8LNgGLG5tLfCrL3W3L|2dWLW3qL4W2L2vW3LaW9LeG5xLgCqL3W3L|2cW3fL9W2L7W2L2uWLdW9LcG5z',
        'LgCqL3W4L|2fW3LW37L5WLcW2LW2L35WaLdG5wLiCqL3W4L|2fW3LW2LW34L7W2L9W4L30WL3WdLcG5sL2CLkCLCnL3W4L|2gW4L2W32L4W2L4W2L8W5LW3L2wWgLdG5rLqCmL3W2L2WL|2iW3LW1l',
        'U1gL2W6LcW9L2xWjLbG42L3C1kLsClL3W2L|2jW2L2W1lULU1cLW8LbWaL2rW3LWlLcG41L3C1kLtCjL4W2L|2jWU3W1pU7LU11LW9LbWbL2qWoLbG41L6C1jLuC6LCbL4WL|2jW22UzLW7LdWdL2p',
        'WoLbG41L8C1gL4C2LpC3L4CaL5WL|2jW24U17LgWLWLWLW3L2rWlLG3L4G44LaC1lLvC9L6WL|2kW2UW22UwLULU6LjWL2W2L2uW4vLaC1mLtCaL6W2L|2kW26UuL4U6LiWL4WL2uW26L4WnL3WLW1',
        'oL3CLcC1mLsC9L7W2L|2kW27UtL4U7L7WL39W1uL3W6L5WnL7W1oLgC1iLwC9L7WL|2lW27UmLW4L5U8LW2L2W3L3aW1rL2W8L6WlL8W1nLhC1fLzC8L8WL|2kW29UqL5U9L4WLWL39W1rL7W3L6Wl',
        'L9W1nLhC1eLzC8L|2kW2aUhLW7L6UcL3dWrL2WwL6W5L5WkLbW1nLgC1fLyC9LmWL|2kW2bUmL9UL3WLW5L3dWrL2WLWuL8WsL8W1nLkC1bLyC2LC8L8W3LaWL|2kW2bUeLhU3W6L3fWrL4WuL8W3L',
        '5WjL8W1mLsCzL3CLzCbLbWL9WL|2kW2bUdLfU5W3L3iWsL5WsL9WL8WhL8W1oLsCyL13CaLcW2L6WL|2kW2bUcLfU6W3L3iWkL2W6L6WqLlWhL7W1nLuCwL13C9LcW5L2WL|2kW2cUbLdU8W2L36WL',
        'cWiL6W5L6WpLmWgL7W1nLuCxL12C9LcW7L|2jW2dU6LhU3gWcLWbL2W4L8W6L7WmLoWfL8W1mLvCuL15C7LdW9L|2jW2cU7LgU3gWoLfW7L6WmLqWdL9W1lLvCtL15CL2W3LdW9L|2jW2cU6LiU3fW',
        'oLcWL3W6L8WjLsWdL9W1jL11C3LCjL14CLjW7L|2jW2bU4LkU3hWoLaW2L4W6L9WiLrWdL9W1kL17C9L19C3LjWL4W2L|2kW2aU2LnU3fWoLbW2L5W8L7WeL3TaW4TeWdL8WL2W1gL1bC4L19C4LkW',
        '2L|2kW2yU3gWnLdWL6W7L7WeL3T8W8TbW2LTcL7WL2W1dL2oCL3C2LlWL|2kW2uU3lWkLfWL9W6L5WeL8T2WbT8W5TbLbW1bL2pC6L|2kW2uU3lWjLeW3LaW6L4W9L4W3T4WsTcL7WL2W18L2hC2W7',
        'C8LlW3L|2jW2tU3mWjLgW3LaW4LW2L2W6LW2L5W2T3WtTeL4W19LCL2hC3W6C8LmW3L|2kW2sU3mWiLhW2LcW2L3WL3W5L8W10TaL7W16L2kC4W5C7LoW4L|2kW2sU3mWiL5W2LaW2LdWL7W6L6W11',
        'TaL8W15L2jC4W3C4W5LpW4L|2kW2nUWUWU3mWiLiW2LdW2L7W6L5WLzTbL8W14L2jC5WC7W4LpW4L|2lW2mUW2U3nWjLwWL9W3LWL7WyTaLaW13L2gC7WC7W6LoW3L|2mW2jUW4U2lWL13WgLxWL9W',
        '6L6WzT9LaW16L2dCfW7LmW4L|2mWU2W2iUWU3pWhLqW2L2W3L9WLW2LW2L6WzT9LaW16L2gCcW7LmW3L|2oW2jUWU3pWgLrW5LdW3L8WzT9LaW16L2gC3WCbW5LkW4L|2nW2kU3rWfLmWL7W3LdW3L',
        '9WuT2L3TbL7W16L2gC2W5C9W5LiW5L|2oW2kU3vW9LcW2L2WaL7WLdW3L8WLWkTL3TmL5W18L2mC7W7LeWLW7L|2oW2kU3wW2LcWkL10W3T3W4T4WT27L2iCbW6LeW8L|2pW2iU3xWLbWlL18WT6WT',
        '27L2gCdW6LdW9L|2pW2jU3wWL9WoL1eW29L2fCdW6LbWLW9L|2qW2hU3xW2L7WpLpW4LWLdW2L4W2cL2bCeW6L6WdL2WL|2rW2gU3wWzL17W2L5W2cL2aCfW2L9W9LW3L|2sW2dU3yWyL1fW2eL2aC',
        'cWLaW4LWL2W3L|2sWUW2aU3yWyL1fW2eL2cClWL4W2LW2L|2wW26U3zW10L1eW2fL2bCkWL3W4L2WL|2xW25U3xW14L1bW2gL2cChW5LWL|2xW23U3yW1aLfW2LpW2gL2cCiW4LWL|2yW5L1vU3zW1',
        'dLbW5LoW2fL2eCiW2L|2yW8L1sU3zW1eL9WaLjW2gL2bC2W2CgW3L|2zW3L3W4L7U4L1eU3yW1fL9WdL8W2L6W2gL2fChW2L|2zW3L4WfL1cU3zW1jL5WgL3W2sL2dChWL|30W3L3WgL1bU3zW1lL3',
        'W3cL2aC|30W3L3WhLsUWU7W9U40W51LCL25CWC|31W2L4WgL4ULpU8WU3W4U3zW39L4W1sL27C|32W3L2WhL2U4LcU8W3UdW4U3yW2dLWuL5W1uL25C|33W2L2WoLaUqW3U3qWL6W2eLW3LWqL6W1u',
        'LkC5L1eC|34W2L3WmL8UsW3U3lWL9W2hLW2LWrL5W1wLgC7L1eC|34W2L4WmL6UsW5U3iWL9W2kLWLWrL6W1xL5CLC4L2CbL1aC|32W5L4WmL4UuW4U3rW2lL4WrL7W2kL18C|33W5L3WmL4UuW5U3',
        'pW2nL4WrL7W6LW2cL18C|36W3L3WmL3UvW4U3WL3lW2nL4WsL8W2LWL2W2bL16ChWL|37W2L5WlL2UvW4U3nW2pL5WrLeW2bL16CgWL|38WL4WpLvW3U3nW2qL4WrL2WL9WL2W2aL16C|38W2L5WmL',
        'xWU3nW2rL5WrLWL8W2L7W7LW3L2W1rL16C|38W3L5WlL4lW2sL4WrLWL7W3LkW1qL17C4W2L|39W2L6WkL4lW2sL5WsL6W4LmW1oL15C5W3L4WL|3aW2L6WjL13WL3gW2uL5WsLW9LlW1oLCL12C6W',
        '2L|3bW2L6WiL18WL3aW2vL6W14LkW1pL10C6W3L|3cWL6WhLvW4L3lW2vL7W14LkW1pLbCLmC7W3L|3kWgLsW2L3W4L3iW2xL6W15LlW16LWgL6C8LeCWCcWL|3lWfLrWL5W6L3fW2zL5W16LiW18L',
        '2WeL5CaLeCeWL|3lWgLtWL6W4L3dW30L4W15LkW5LWxL6WgL3CcL9CWC|3mWfLfW6LhW4L3bW30L4W14LmW4LWtLaWiL2CbL5WC|rWU2tWhLdW7LiW4L3bW2zL5W12LoWL4WsLbWsL7WC|3lWhLdW6',
        'LlW6L37W2zL6W10LWLsWrLdWrL7WC|sW2U2rWiLcW6LsW2L2W2L30W30L6WzLtWrLfWpL6W4C|sW2U2sWhLcW6LcWLhW5L2zW30L7WyLuWoLhWpL5W4C|3oWgL9W8LsWLW8L2xW2zL7WwLwWnLjWnL',
        '6W4C|3pWiL2WaLkW3L5W9L2WL3W2L2sW30L7WuLxWmLlWnL6W2ClW2LWL|3sWsLkW2LWL9WL32W31L6WtLyWlLmWoLsW3L|3tWrL40W32L7WqLzWkLnWoLsW3L|3wWnL3iWLhW33L7WnLWL11WiLoW',
        'pLrW4L|3zWkL40W33L8WjL16WhLpW4L2WkLqW4L|40W5L3WaL41W34L7WiL17WfLqW3L4WmLnW3L|49WjL3rW34L6WjL18WcL10WlLnW3L|4bWiL3bWLdW36L6WfL1bWcL10WmLmW3L|4bWiL3pW38',
        'L4WcL1fWbL10WmLoWL|4dWgL3pW39L3WbL1gWbL10WmLnW5L|4gWdL3qW39L3W7L1jWcL10WmLrWLWL|4lW8L3pW3bL2W4L1nWbL10W3L2WhLmW2L4WL|4lW8L3pW3cLlW2L15WaLpWLbW3L4WeLoW',
        'L|4nW6LnW2L5WN2vW3cL1rWaLpWLbW3L5WdLmWL5W2LW2L|4nW6LlW2L36W37LgWL1dW9LpWLaWLWL7WcLqWL4W2L|4oW4LkW4L2W5L2yW3aL9W6L1eW8L11W2L7WbLrW2LWLW2L|4pW4LgWeLaW3L',
        'WL2lW39L3WbL1eW8L11W2L8W9LsWLWL|4oW6LfW7LWcL2W4L2WL2lW3nL1eW7L12WLcW3LxWL|4rW3LfW7L2WiL2pW3lL1fW5L2WL10WLcW3LwWL2WL|4sW4L4W4L4W8L2WkL2nW3kL1gW4L3W2LnW',
        'LbW3LaWLpWL9WL2WLWL|4tW7L3W2L2WvL2oW3jL1gW3L4W2LyW4L1eW2L|4wW3L4W12L2lW3iL1iW2L4W3LyW4L19W7L'
    ].join('');
    const COLS = 644;
    const CELL = 0.5;
    const WEST = -170;
    const NORTH = 103.984; // the grid's top edge, in Mercator degrees
    const CODES = ' LUGTNCD';

    const mercator = lat => Math.log(Math.tan(Math.PI / 4 + lat * Math.PI / 360)) * 180 / Math.PI;
    // a place in map units: degrees from the left edge and from the top edge
    const spot = (lon, lat) => [lon - WEST, NORTH - mercator(lat)];
    const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
    const lerp = (a, b, t) => a + (b - a) * t;
    const ease = t => t * t * (3 - 2 * t);

    // where each country's dot sits, how wide the view is there (in degrees), and where its label goes
    const COUNTRIES = {
        us: { code: 'U', at: spot(-97, 39.5), wide: 66, label: [0, 30, 'center'] },
        de: { code: 'G', at: spot(10.2, 51), wide: 30, label: [20, -14, 'left'] },
        tr: { code: 'T', at: spot(35, 39.2), wide: 36, label: [0, 30, 'center'] },
        nl: { code: 'N', at: spot(5.5, 52.3), wide: 21, label: [-18, -12, 'right'] },
        cn: { code: 'C', at: spot(104, 35.5), wide: 66, label: [0, 30, 'center'] },
        dk: { code: 'D', at: spot(9.4, 56), wide: 22, label: [18, -10, 'left'] }
    };
    // how far each leg bows, as a share of its length: up is positive
    const BOW = [0.2, 0.3, -0.34, 0.6, 0.24, 0.36, -0.13, 0.33];
    const WHOLE = { at: [172, 59], wide: 268, tall: 88 }; // the view that shows every leg

    // The map itself: given where the packet is, it works out the view and draws it.
    function makeMap(stops) {
        const rows = LAND.split('|').map(row => {
            const cells = new Uint8Array(COLS);
            let x = 0;
            row.replace(/([0-9a-z]*)([A-Z])/g, (m, n, code) => {
                const count = n ? parseInt(n, 36) : 1;
                const kind = Math.max(0, CODES.indexOf(code));
                if (kind) cells.fill(kind, x, x + count);
                x += count;
                return m;
            });
            return cells;
        });
        const legs = stops.slice(1).map((key, i) => {
            const a = COUNTRIES[stops[i]].at, b = COUNTRIES[key].at;
            const far = Math.hypot(b[0] - a[0], b[1] - a[1]);
            return { a, b, far, m: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - far * BOW[i] * 1.15] };
        });
        const on = (leg, t) => {
            const u = 1 - t;
            return [0, 1].map(k => u * u * leg.a[k] + 2 * u * t * leg.m[k] + t * t * leg.b[k]);
        };
        // the whole trip is shown at the second to last stop: home again, all legs in view
        const view = (i, w, h) => {
            if (i === stops.length - 2) {
                return { x: WHOLE.at[0], y: WHOLE.at[1], s: Math.min(w / WHOLE.wide, h / WHOLE.tall) };
            }
            const c = COUNTRIES[stops[i]];
            const wide = c.wide * (w < 520 ? 0.86 : 1);
            let s = Math.max(w / wide / (w > h * 1.6 ? 1.35 : 1), 1);
            // stop at a size where the dots are even, not half-way to a finer grid
            const want = w < 520 ? 6.2 : 8;
            const size = 2 ** (Math.log2(CELL * s / want) - Math.floor(Math.log2(CELL * s / want)));
            if (size < 1.2) s *= 1.21 / size;
            return { x: c.at[0], y: c.at[1], s };
        };
        function camera(u, w, h) {
            const i = clamp(Math.floor(u), 0, stops.length - 2);
            const t = u - i;
            const a = view(i, w, h), b = view(i + 1, w, h);
            const e = ease(ease(t));
            const dx = Math.abs(a.x - b.x), dy = Math.abs(a.y - b.y);
            // pull back far enough mid-way to see both ends of the leg
            const both = Math.min(w * 0.74 / Math.max(dx, 1), h * 0.6 / Math.max(dy, 1));
            const mid = (Math.log(a.s) + Math.log(b.s)) / 2;
            const dip = Math.min(0, Math.log(both) - mid);
            return { x: lerp(a.x, b.x, e), y: lerp(a.y, b.y, e), s: Math.exp(lerp(Math.log(a.s), Math.log(b.s), e) + dip * Math.sin(Math.PI * t) ** 2) };
        }

        const glow = {}; // per country: 0 not seen yet, 0.5 visited, 1 here now
        Object.keys(COUNTRIES).forEach(key => { glow[key] = 0; });
        const kinds = Object.fromEntries(Object.entries(COUNTRIES).map(([key, c]) => [CODES.indexOf(c.code), key]));

        // moves the highlights toward where they should be; true while something still changes
        function settle(u, dt) {
            const here = Math.round(u);
            let busy = false;
            Object.keys(glow).forEach(key => {
                let goal = 0;
                stops.forEach((s, i) => { if (s === key && i <= u + 0.02) goal = Math.max(goal, 0.5); });
                if (stops[here] === key && Math.abs(u - here) < 0.12) goal = 1;
                const gap = goal - glow[key];
                if (!gap) return;
                busy = true;
                glow[key] = Math.abs(gap) < 0.01 || dt > 1 ? goal : glow[key] + gap * Math.min(1, dt * 7);
            });
            return busy;
        }

        function dots(ctx, cam, w, h, c) {
            const px = CELL * cam.s;
            const want = w < 520 ? 6.2 : 8;
            let step = 1;
            while (px * step < want) step *= 2;
            // the finer rows grow in as the view gets closer, so nothing pops
            const fine = clamp((px * step / want - 1) * 5, 0, 1);
            const left = cam.x - w / 2 / cam.s, top = cam.y - h / 2 / cam.s;
            const c0 = Math.floor(left / CELL / step) * step, c1 = Math.ceil((left + w / cam.s) / CELL);
            const r0 = Math.floor(top / CELL / step) * step, r1 = Math.ceil((top + h / cam.s) / CELL);
            const big = px * step * 0.46;
            const batches = {};
            for (let r = Math.max(0, r0); r < Math.min(rows.length, r1 + 1); r += step) {
                const row = rows[r];
                const y = ((r + 0.5) * CELL - top) * cam.s;
                for (let k = Math.max(0, c0); k < Math.min(COLS, c1 + 1); k += step) {
                    const kind = row[k];
                    if (!kind) continue;
                    const coarse = !(r % (step * 2)) && !(k % (step * 2));
                    const g = kinds[kind] ? glow[kinds[kind]] : 0;
                    let size = coarse ? big * lerp(1.35, 1, fine) : big * fine;
                    if (g) size = Math.max(size, big * lerp(0.6, 1, fine)) * (1 + 0.22 * Math.max(0, g - 0.5) * 2);
                    if (size < 0.6) continue;
                    const name = g > 0.5 ? kinds[kind] : g > 0.04 ? 'seen' : 'land';
                    (batches[name] = batches[name] || []).push(((k + 0.5) * CELL - left) * cam.s - size / 2, y - size / 2, size);
                }
            }
            Object.entries(batches).forEach(([name, list]) => {
                ctx.globalAlpha = 1;
                ctx.fillStyle = name === 'land' ? c.land : name === 'seen' ? c.seen : c.now;
                if (name !== 'land' && name !== 'seen') {
                    ctx.fillStyle = c.seen;
                    for (let i = 0; i < list.length; i += 3) ctx.fillRect(list[i], list[i + 1], list[i + 2], list[i + 2]);
                    ctx.globalAlpha = (glow[name] - 0.5) * 2;
                    ctx.fillStyle = c.now;
                }
                for (let i = 0; i < list.length; i += 3) ctx.fillRect(list[i], list[i + 1], list[i + 2], list[i + 2]);
            });
            ctx.globalAlpha = 1;
        }

        let still = null, lastKey = '';
        function draw(ctx, u, time, w, h, c, names) {
            const cam = camera(u, w, h);
            const X = p => [(p[0] - cam.x) * cam.s + w / 2, (p[1] - cam.y) * cam.s + h / 2];
            // the dots are drawn once and kept while the view rests
            const key = [cam.x, cam.y, cam.s, w, h, c.bg, ...Object.values(glow)].join();
            if (key !== lastKey || typeof document === 'undefined') { lastKey = key; still = null; dots(ctx, cam, w, h, c); }
            else {
                if (!still) {
                    const ratio = Math.min(2, window.devicePixelRatio || 1);
                    still = document.createElement('canvas');
                    still.width = Math.round(w * ratio); still.height = Math.round(h * ratio);
                    const layer = still.getContext('2d');
                    layer.setTransform(ratio, 0, 0, ratio, 0, 0);
                    dots(layer, cam, w, h, c);
                }
                ctx.drawImage(still, 0, 0, w, h);
            }
            const small = w < 520;
            const last = legs.length - 1; // the bonus leg is dashed
            ctx.lineCap = 'round';
            const curve = (leg, t) => {
                const n = 36;
                ctx.beginPath();
                for (let i = 0; i <= n; i += 1) {
                    const [x, y] = X(on(leg, t * i / n));
                    if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y);
                }
                ctx.stroke();
            };
            legs.forEach((leg, i) => {
                const t = clamp(u - i, 0, 1);
                if (!t) return;
                const now = t < 1 || u - i < 1.02;
                ctx.setLineDash(i === last ? [7, 8] : []);
                ctx.strokeStyle = c.bg;
                ctx.lineWidth = small ? 5 : 6.5;
                ctx.globalAlpha = 0.75;
                if (i !== last) curve(leg, t);
                ctx.globalAlpha = 1;
                ctx.strokeStyle = now ? c.ink : c.muted;
                ctx.lineWidth = now ? (small ? 2.4 : 3) : (small ? 1.8 : 2.2);
                curve(leg, t);
            });
            ctx.setLineDash([]);
            // stops reached so far
            const here = Math.round(u);
            const seen = new Set(stops.filter((s, i) => i <= u + 0.02));
            const size = small ? 13 : 15;
            ctx.textBaseline = 'middle';
            const taken = []; // label boxes already on the map: a later one that would overlap is left out
            [...seen].sort((a, b) => (b === stops[here]) - (a === stops[here])).forEach(key => {
                const place = COUNTRIES[key];
                const [x, y] = X(place.at);
                if (x < -40 || x > w + 40 || y < -40 || y > h + 40) return;
                const now = stops[here] === key && Math.abs(u - here) < 0.12;
                if (now && time !== null) {
                    const p = (time * 0.7) % 1;
                    ctx.globalAlpha = 1 - p;
                    ctx.strokeStyle = c.ink;
                    ctx.lineWidth = 2;
                    ctx.beginPath(); ctx.arc(x, y, 8 + p * 22, 0, 7); ctx.stroke();
                    ctx.globalAlpha = 1;
                }
                ctx.beginPath();
                ctx.arc(x, y, now ? 8 : 6, 0, 7);
                ctx.fillStyle = now ? c.ink : c.bg;
                ctx.fill();
                ctx.strokeStyle = now ? c.bg : c.ink;
                ctx.lineWidth = 2.5;
                ctx.stroke();
                const [ox, oy, align] = place.label;
                ctx.font = `600 ${size}px "IBM Plex Sans", system-ui, sans-serif`;
                const text = names[key];
                const wide = ctx.measureText(text).width;
                let lx = x + ox - (align === 'center' ? wide / 2 : align === 'right' ? wide : 0);
                lx = clamp(lx, 12, w - wide - 12);
                const ly = clamp(y + oy, 16, h - 16);
                const label = [lx - 7, ly - size * 0.8, lx + wide + 7, ly + size * 0.8];
                if (taken.some(b => label[0] < b[2] && label[2] > b[0] && label[1] < b[3] && label[3] > b[1])) return;
                taken.push(label);
                ctx.globalAlpha = 0.9;
                ctx.fillStyle = c.bg;
                ctx.fillRect(lx - 7, ly - size * 0.8, wide + 14, size * 1.6);
                ctx.globalAlpha = 1;
                ctx.textAlign = 'left';
                ctx.fillStyle = now ? c.ink : c.muted;
                ctx.fillText(text, lx, ly + 1);
            });
            // the packet, while it is on its way
            const i = clamp(Math.floor(u), 0, legs.length - 1);
            const t = u - i;
            if (t > 0.01 && t < 0.99) {
                const [x, y] = X(on(legs[i], t));
                const [x2, y2] = X(on(legs[i], Math.min(1, t + 0.02)));
                ctx.save();
                ctx.translate(x, y);
                ctx.rotate(Math.atan2(y2 - y, x2 - x));
                ctx.fillStyle = c.bg;
                ctx.fillRect(-15, -9, 30, 18);
                ctx.fillStyle = c.now;
                ctx.fillRect(-12, -6, 24, 12);
                ctx.restore();
            }
        }
        return { draw, settle };
    }

    window.GraphMap = { makeMap }; // also used to draw stills when this file is checked outside a browser

    (window.GraphParts = window.GraphParts || []).push(kit => {
        const { $, $$, calm, ink, addTask, fit, draggable } = kit;
        const panel = $('#places');
        if (!panel) return;
        const canvas = $('#placesMap');
        const track = $('#routeTrack');
        const packet = $('#routePacket');
        const items = $$('.stop', panel).map(el => ({
            el, button: $('button', el), key: el.dataset.at,
            country: $('b', el).textContent, line: $('small', el).textContent,
            part: el.dataset.part, more: el.dataset.more || ''
        }));
        const END = items.length - 1; // the bonus stop
        const HOME = END - 1;
        const map = makeMap(items.map(i => i.key));
        const names = Object.fromEntries(items.map(i => [i.key, i.country]));
        // how many different countries the route has reached by each stop
        const reached = items.map((item, i) => new Set(items.slice(0, Math.min(i, HOME) + 1).map(it => it.key)).size);
        const five = reached[HOME];
        const out = { n: $('#placeN'), country: $('#placeCountry'), line: $('#placeLine'), part: $('#placePart'), more: $('#placeMore') };
        const box = $('#placeNow');
        const playButton = $('#routePlay');

        let u = 0;
        let trip = null; // { from, to, t, time }
        let playing = false;
        let touched = false; // the route sets off by itself only if nobody has used it yet
        let rest = 0;
        let shown = -1;
        let drawn = '';

        function show(i, spoken) {
            if (i === shown) return;
            shown = i;
            const item = items[i];
            box.setAttribute('aria-live', spoken ? 'polite' : 'off');
            out.n.textContent = i === END ? 'Bonus stamp' : `Stop ${i + 1} of ${END}`;
            out.country.textContent = item.country;
            out.line.textContent = item.line;
            out.part.textContent = item.part;
            out.more.textContent = item.more;
            if (!item.more) {
                const count = document.createElement('span');
                count.className = 'places__count';
                for (let k = 0; k < five; k += 1) {
                    const cell = document.createElement('i');
                    if (k < reached[i]) cell.className = 'is-on';
                    count.append(cell);
                }
                out.more.append(count, `${reached[i]} of ${five} countries`);
            }
            if (!calm) { box.classList.remove('is-new'); void box.offsetWidth; box.classList.add('is-new'); }
            items.forEach((it, k) => {
                it.el.classList.toggle('is-now', k === i);
                if (k === i) it.button.setAttribute('aria-current', 'step'); else it.button.removeAttribute('aria-current');
            });
        }
        function mark() {
            items.forEach((it, k) => it.el.classList.toggle('is-past', k <= u + 0.02));
            track.style.setProperty('--u', (u / END).toFixed(4));
        }
        function setPlaying(on) {
            playing = on;
            panel.classList.toggle('is-playing', on);
            $('span', playButton).textContent = on ? 'Pause' : u >= HOME ? 'Travel again' : 'Travel';
        }
        function go(i, spoken = true) {
            const to = clamp(i, 0, END);
            const far = Math.abs(to - u);
            if (calm || far < 0.001) { u = to; trip = null; map.settle(u, 9); }
            else trip = { from: u, to, t: 0, time: clamp(1.1 + far * 0.75, 0.5, 3.6) * (far < 0.6 ? 0.6 : 1) };
            show(to, spoken);
            mark();
            task.wake(3);
        }

        function step(dt, time) {
            const w = canvas.clientWidth, h = canvas.clientHeight;
            if (!w) return false;
            if (trip) {
                trip.t = Math.min(1, trip.t + dt / trip.time);
                u = lerp(trip.from, trip.to, ease(trip.t));
                if (trip.t === 1) { u = trip.to; trip = null; rest = 0; }
                mark();
            } else if (playing) {
                rest += dt;
                if (u >= HOME) setPlaying(false);
                else if (rest > 1.9) go(Math.floor(u) + 1, false);
            }
            map.settle(u, dt);
            const ctx = fit(canvas, w, h);
            ctx.clearRect(0, 0, w, h);
            map.draw(ctx, u, calm ? null : time, w, h, { ...ink, land: ink.line, seen: ink.edge }, names);
            return true;
        }

        const stop = () => { touched = true; setPlaying(false); rest = 0; };
        items.forEach((item, i) => item.button.addEventListener('click', () => { stop(); go(i); }));
        $('#routeNext').addEventListener('click', () => { stop(); go(shown >= END ? 0 : shown + 1); });
        $('#routePrev').addEventListener('click', () => { stop(); go(shown <= 0 ? END : shown - 1); });
        playButton.addEventListener('click', () => {
            if (playing) { stop(); if (trip) go(Math.round(u)); return; }
            if (calm) { go(shown >= HOME ? 0 : shown + 1); return; }
            touched = true;
            setPlaying(true);
            rest = 9;
            if (u >= HOME) { u = 0; trip = null; show(0, false); mark(); rest = 0.6; }
            task.wake();
        });
        // drag the packet along the wire: it slows down near a stop
        const magnet = v => { const i = Math.floor(v); return i + ease(clamp((v - i - 0.18) / 0.64, 0, 1)); };
        draggable(packet, {
            slop: 2,
            start() { stop(); trip = null; packet.classList.add('is-held'); },
            move(dx, dy, event) {
                const r = track.getBoundingClientRect();
                u = magnet(clamp((event.clientX - r.left) / r.width, 0, 1) * END);
                show(Math.round(u), false);
                mark();
                task.wake();
            },
            end() { packet.classList.remove('is-held'); go(Math.round(u)); }
        });

        const task = addTask(canvas, step, '0px');
        show(0, false);
        mark();
        setPlaying(false);
        if (!calm && 'IntersectionObserver' in window) {
            const watch = new IntersectionObserver(entries => {
                if (!entries[entries.length - 1].isIntersecting) return;
                watch.disconnect();
                setTimeout(() => { if (!touched && !playing) setPlaying(true); }, 500);
            }, { threshold: 0.55 });
            watch.observe(canvas);
        }
    });
})();

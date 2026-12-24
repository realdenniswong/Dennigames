local menus = require("base/game/constants").character_menus

return require("touch-controls/picker").extend(function(state)
    return state.menu ~= menus.options
end)

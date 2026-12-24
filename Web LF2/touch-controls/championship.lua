local phases = require("base/game/constants").championship_states

return require("touch-controls/picker").extend(function(state)
    return state.state == phases.selecting
end)

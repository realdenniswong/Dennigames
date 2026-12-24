local devices = require("base/game/constants").input_devices
local directions = {"u", "d", "l", "r"}
local actions = {[0] = "c", [1] = "b", [2] = "f"}

return function(controls)
    local read = controls.read

    function controls.read(settings, raw)
        local input = read(settings, raw)
        local pad = input.pads[devices.controller_one]
        if not pad or settings.sets[1].device ~= devices.keyboard then return input end
        for _, set in ipairs(settings.sets) do
            if set.device == devices.controller_one then return input end
        end

        -- Let the first unassigned controller drive Player 1 through the same input as the keyboard.
        local held = input[0]
        for _, direction in ipairs(directions) do
            if pad.dirs[direction] and not held:find(direction, 1, true) then held = held .. direction end
        end
        for button = 0, 2 do
            local action = actions[button]
            if pad.buttons[button] and not held:find(action, 1, true) then held = held .. action end
        end
        input[0] = held
        return input
    end

    return controls
end

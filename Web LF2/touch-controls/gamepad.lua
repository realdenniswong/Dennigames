local screen = require("base/game/constants").screen

local action_row_bottom = 90
local actions = {
    c = {label = "Attack", from = {188, 92, 44}, layout = {278, action_row_bottom, 48}},
    b = {label = "Jump", from = {180, 186, 32}, layout = {174, action_row_bottom, 42}},
    f = {label = "Defense", from = {282, 150, 32}, layout = {70, action_row_bottom, 45}},
}
local default_screen = {left = 0, top = 0, right = screen.width, bottom = screen.height}

local function keep_actions(state)
    local buttons = {}
    for _, button in ipairs(state.buttons) do
        local action = actions[button.action]
        if action then
            button.label = action.label
            buttons[#buttons + 1] = button
        end
    end
    state.buttons = buttons
end

return function(gamepad)
    local create, update = gamepad.create, gamepad.update

    function gamepad.create(layout, digipad)
        -- Use the action row for the stock layout and keep manually configured positions and sizes.
        for key, action in pairs(actions) do
            local button = layout[key]
            local from, to = action.from, action.layout
            if button.right == from[1] and button.bottom == from[2] and button.radius == from[3] then
                layout[key] = {right = to[1], bottom = to[2], radius = to[3]}
            end
        end
        local state = create(layout, digipad)
        keep_actions(state)
        return state
    end

    function gamepad.update(state, input, mode)
        local old, next_screen = state.screen, input.screen or default_screen
        if old.left ~= next_screen.left or old.top ~= next_screen.top
           or old.right ~= next_screen.right or old.bottom ~= next_screen.bottom then
            -- The engine rebuilds its button list on resize. Filter it before processing live touches.
            update(state, {screen = next_screen, touch_active = false}, mode)
            keep_actions(state)
        end
        return update(state, input, mode)
    end

    return gamepad
end

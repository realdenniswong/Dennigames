local unlock = require("base/game/unlock")
local picker = {}

-- Start with a nonmatching key to clear a partial entry, then send the actual cheat.
local cheat = {presses = {0, 0x4c, 0x46, 0x32, 0xbe, 0x4e, 0x45, 0x54}}
local cheat_button = {x = 12, y = 12, width = 128, height = 90}

local function hit(input, button)
    local x, y = input.pointer_x, input.pointer_y
    return x >= button.x and x < button.x + button.width and y >= button.y and y < button.y + button.height
end

local function draw_button(context, button, label, value, active)
    local x, y, w, h = button.x, button.y, button.width, button.height
    local r, g, b = active and 29 or 21, active and 94 or 35, active and 79 or 57
    context.fill(x + 4, y, w - 8, h, 101, 133, 178)
    context.fill(x, y + 4, w, h - 8, 101, 133, 178)
    context.fill(x + 4, y + 2, w - 8, h - 4, r, g, b)
    context.fill(x + 2, y + 4, w - 4, h - 8, r, g, b)
    context.text(label, x + w / 2, y + math.floor((h - 48) / 2), "center", 21, 0xffffff)
    context.text(value, x + w / 2, y + math.floor((h - 48) / 2) + 28, "center", 18, 0xd9ebff)
end

function picker.extend(is_picking)
    return function(screen_module)
        local update, draw = screen_module.update, screen_module.draw

        function screen_module.update(state, input, context)
            if input.click and is_picking(state) and hit(input, cheat_button) then
                unlock.observe(cheat)
            end
            return update(state, input, context)
        end

        function screen_module.draw(state, context)
            draw(state, context)
            if not is_picking(state) then return end
            local enabled = unlock.flags.characters == 1
            draw_button(context, cheat_button, "LF2.NET", enabled and "ON" or "OFF", enabled)
        end

        return screen_module
    end
end

return picker

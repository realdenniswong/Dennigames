local menus = require("base/game/constants").character_menus
local unlock = require("base/game/unlock")

-- Clear partial matches before sending the original unlock word to the keyboard handler.
local cheat = {presses = {0, 0x4c, 0x46, 0x32, 0xbe, 0x4e, 0x45, 0x54}}
local x, y, width, height = 12, 12, 128, 90

local function hit(pointer_x, pointer_y)
    return pointer_x >= x and pointer_x < x + width and pointer_y >= y and pointer_y < y + height
end

return function(selection)
    local update, draw = selection.update, selection.draw

    function selection.update(state, input, context)
        state.touch_cheat = input.touch_active
        if state.touch_cheat and state.menu ~= menus.options and input.click
           and hit(input.pointer_x, input.pointer_y) then
            unlock.observe(cheat)
        end
        update(state, input, context)
    end

    function selection.draw(state, context)
        draw(state, context)
        if not state.touch_cheat or state.menu == menus.options then return end
        local enabled = unlock.flags.characters == 1
        context.fill(x, y, width, height, 101, 127, 183)
        context.fill(x + 2, y + 2, width - 4, height - 4, 25, enabled and 62 or 37, enabled and 52 or 69)
        context.text("LF2.NET", x + width / 2, y + 18, "center", 22, 0xffffff)
        context.text(enabled and "ON" or "OFF", x + width / 2, y + 51, "center", 18, 0xffffff)
    end

    return selection
end

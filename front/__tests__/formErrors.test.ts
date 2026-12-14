import { describe, expect, it } from "vitest";

import { ApiError } from "@/lib/api";
import {
  clearFieldError,
  parseFieldErrors,
  translateValidationMessage,
} from "@/lib/formErrors";

describe("translateValidationMessage", () => {
  it("keeps English messages in en", () => {
    expect(
      translateValidationMessage("This field may not be blank.", "en"),
    ).toBe("This field may not be blank.");
  });

  it("translates common validators to Myanmar", () => {
    expect(
      translateValidationMessage("This field may not be blank.", "my"),
    ).toBe("ဤအကွက်ကို အလွတ်မထားရပါ။");
    expect(
      translateValidationMessage(
        "Enter a valid phone number using digits and + - ( ) spaces only.",
        "my",
      ),
    ).toBe("ဖုန်းနံပါတ်တွင် ကိန်းဂဏန်းနှင့် + - ( ) နေရာလွတ်သာ သုံးပါ။");
    expect(translateValidationMessage("This field is required.", "my")).toBe(
      "ဤအကွက် လိုအပ်သည်။",
    );
  });

  it("translates max-length pattern", () => {
    expect(
      translateValidationMessage(
        "Ensure this field has no more than 30 characters.",
        "my",
      ),
    ).toBe("ဤအကွက်သည် စာလုံး 30 လုံးထက် မကျော်ရပါ။");
  });

  it("falls back for unknown Myanmar messages", () => {
    expect(translateValidationMessage("Something weird happened.", "my")).toBe(
      "အချက်အလက် မမှန်ကန်ပါ။",
    );
  });
});

describe("parseFieldErrors", () => {
  it("maps ApiError field keys to translated messages", () => {
    const error = new ApiError("Validation failed.", 400, {
      receiver_phone: ["This field may not be blank."],
      shop: ["This field is required."],
    });

    const parsed = parseFieldErrors(error, "my");
    expect(parsed.fields.receiver_phone).toBe("ဤအကွက်ကို အလွတ်မထားရပါ။");
    expect(parsed.fields.shop).toBe("ဤအကွက် လိုအပ်သည်။");
    expect(parsed.form).toBeUndefined();
  });

  it("puts detail/non_field_errors on form", () => {
    const error = new ApiError("Validation failed.", 400, {
      detail: ["Invalid username or password."],
    });
    const parsed = parseFieldErrors(error, "my");
    expect(parsed.form).toBe("အသုံးပြုသူအမည် သို့မဟုတ် စကားဝှက် မမှန်ကန်ပါ။");
  });

  it("passes through English field messages", () => {
    const error = new ApiError("Validation failed.", 400, {
      name: ["This field may not be blank."],
    });
    const parsed = parseFieldErrors(error, "en");
    expect(parsed.fields.name).toBe("This field may not be blank.");
  });
});

describe("clearFieldError", () => {
  it("removes a single key", () => {
    expect(clearFieldError({ name: "x", phone: "y" }, "name")).toEqual({
      phone: "y",
    });
  });
});

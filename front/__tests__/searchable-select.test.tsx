import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import SearchableSelect from "@/components/SearchableSelect";

describe("SearchableSelect", () => {
  it("filters options while typing and selects a match", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();

    render(
      <SearchableSelect
        value="Yangon"
        options={["Yangon", "Sanchaung", "Bahan"]}
        onChange={onChange}
        aria-label="Township"
      />,
    );

    const input = screen.getByRole("combobox", { name: "Township" });
    await user.click(input);
    await user.clear(input);
    await user.type(input, "San");

    expect(screen.getByRole("option", { name: "Sanchaung" })).toBeInTheDocument();
    expect(screen.queryByRole("option", { name: "Bahan" })).not.toBeInTheDocument();

    await user.click(screen.getByRole("option", { name: "Sanchaung" }));
    expect(onChange).toHaveBeenCalledWith("Sanchaung");
  });
});

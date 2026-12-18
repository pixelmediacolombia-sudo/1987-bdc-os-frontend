import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import ConversationAgentsView from "./ConversationAgentsView";

const mocks = vi.hoisted(() => ({ listDealers: vi.fn(), models: vi.fn(), list: vi.fn(), save: vi.fn() }));
vi.mock("../../../core/container", () => ({ appServices: { contacts: { listDealers: mocks.listDealers }, conversationAgents: { models: mocks.models, list: mocks.list, save: mocks.save } } }));
vi.mock("../admin/DealerPolicyOverridesPanel", () => ({ DealerPolicyOverridesPanel: ({ dealerId }: { dealerId: string }) => <div>Política cargada para {dealerId}</div> }));
afterEach(cleanup);

describe("conversation agent settings", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.listDealers.mockResolvedValue([{ id: "dealer-test", name: "Dealer de prueba" }]);
    mocks.models.mockResolvedValue({ models: ["gpt-6-luna"], providerConfigured: true });
    mocks.list.mockResolvedValue([]);
    mocks.save.mockImplementation(async (input) => ({ id: "agent-test", ...input, createdAt: "2026-12-03T12:00:00.000Z", updatedAt: "2026-12-03T12:00:00.000Z" }));
  });

  it("creates agents disabled by default and exposes only the backend model allowlist", async () => {
    render(<ConversationAgentsView />);
    expect(await screen.findByRole("heading", { name: "SofIA" })).toBeTruthy();
    expect(screen.queryByRole("combobox", { name: "Dealer de SofIA" })).toBeNull();
    expect(await screen.findByText(/la política y la clasificación A\/B\/C/i)).toBeTruthy();
    expect(await screen.findByRole("option", { name: "gpt-6-luna" })).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Nombre"), { target: { value: "Primer contacto" } });
    fireEvent.change(screen.getByLabelText("Instrucciones esenciales"), { target: { value: "Saluda y pregunta en qué podemos ayudar." } });
    fireEvent.click(screen.getByRole("button", { name: "Crear agente" }));
    await waitFor(() => expect(mocks.save).toHaveBeenCalledWith(expect.objectContaining({ name: "Primer contacto", model: "gpt-6-luna", enabled: false }), undefined));
    expect(await screen.findByText("Primer contacto")).toBeTruthy();
  });

  it("keeps the dealer selector when the user can manage multiple dealers", async () => {
    mocks.listDealers.mockResolvedValue([{ id: "dealer-test", name: "Dealer de prueba" }, { id: "dealer-other", name: "Otro dealer" }]);
    render(<ConversationAgentsView />);
    const dealerSelect = await screen.findByRole("combobox", { name: "Dealer de SofIA" });
    fireEvent.change(dealerSelect, { target: { value: "dealer-other" } });
    await waitFor(() => expect(mocks.list).toHaveBeenCalledWith("dealer-other"));
    fireEvent.click(screen.getByRole("tab", { name: "Política de SofIA" }));
    expect(await screen.findByText("Política cargada para dealer-other")).toBeTruthy();
  });
});

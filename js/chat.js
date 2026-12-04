/**
 * KD's Business Hub - Private Per-Item Customer-to-Owner Chat System
 * - Triggered directly from any item's Quick View / Detail modal ("Chat with KD").
 * - Each (customer, item) pair gets its own separate, private chat thread.
 * - Messages are strictly isolated per customer (never visible to other customers).
 * - Customers can view "All Item Chats" to revisit any previous item conversation.
 */

window.CustomerChat = {
  isOpen: false,
  view: "inbox", // 'inbox' | 'thread'
  chats: [],
  activeChat: null,
  activeMessages: [],
  pollTimer: null,

  async init() {
    this.renderWidget();
    await this.refreshIdentity();

    window.addEventListener("storage", (e) => {
      if (e.key === "kds_product_chats" || e.key === "kds_product_chat_messages") {
        this.refreshCurrentView();
      }
    });

    if (this.pollTimer) clearInterval(this.pollTimer);
    this.pollTimer = setInterval(() => {
      this.refreshCurrentView();
    }, 3500);
  },

  async refreshIdentity() {
    const id = window.Auth?.getCustomerChatIdentity()?.id;
    this.chats = await window.KD_DB.getMyProductChats(id);
    if (this.activeChat && this.activeChat.customer_id !== id) {
      this.activeChat = null;
      this.activeMessages = [];
      this.view = "inbox";
    }
    this.updateUnreadBadge();
    if (this.isOpen) {
      await this.refreshCurrentView();
    }
  },

  async refreshCurrentView() {
    const identity = window.Auth?.getCustomerChatIdentity();
    if (!identity) return;

    this.chats = await window.KD_DB.getMyProductChats(identity.id);
    this.updateUnreadBadge();

    if (!this.isOpen) return;

    if (this.view === "thread" && this.activeChat) {
      this.activeMessages = await window.KD_DB.getProductChatMessages(
        this.activeChat.id,
        identity.id,
        false
      );
      this.renderBody();
    } else {
      this.renderBody();
    }
  },

  updateUnreadBadge() {
    const unread = this.chats.filter((c) => c.unread_by_customer).length;
    document.querySelectorAll(".customer-chat-unread-badge").forEach((el) => {
      if (unread > 0) {
        el.textContent = unread;
        el.classList.remove("hidden");
      } else {
        el.classList.add("hidden");
      }
    });
  },

  async openProductChat(product) {
    if (!product) return;
    const identity = window.Auth?.getCustomerChatIdentity();
    const chat = await window.KD_DB.getOrCreateProductChat({
      customerId: identity.id,
      customerName: identity.name,
      customerEmail: identity.email,
      product
    });

    this.activeChat = chat;
    this.view = "thread";
    await window.KD_DB.markProductChatRead(chat.id, "customer");
    this.chats = await window.KD_DB.getMyProductChats(identity.id);
    this.activeMessages = await window.KD_DB.getProductChatMessages(chat.id, identity.id, false);
    this.openDrawer();
  },

  async openInbox() {
    const identity = window.Auth?.getCustomerChatIdentity();
    this.chats = await window.KD_DB.getMyProductChats(identity.id);
    this.view = "inbox";
    this.openDrawer();
  },

  async openExistingChat(chatId) {
    const identity = window.Auth?.getCustomerChatIdentity();
    this.chats = await window.KD_DB.getMyProductChats(identity.id);
    const chat = this.chats.find((c) => c.id === chatId);
    if (!chat) return;
    this.activeChat = chat;
    this.view = "thread";
    await window.KD_DB.markProductChatRead(chat.id, "customer");
    this.activeMessages = await window.KD_DB.getProductChatMessages(chat.id, identity.id, false);
    this.updateUnreadBadge();
    this.renderBody();
  },

  openDrawer() {
    this.isOpen = true;
    const box = document.getElementById("chat-window-box");
    if (box) {
      box.classList.remove("hidden", "scale-95", "opacity-0");
      box.classList.add("scale-100", "opacity-100");
    }
    this.renderBody();
  },

  toggleChat() {
    if (this.isOpen) {
      this.closeDrawer();
    } else {
      this.openInbox();
    }
  },

  closeDrawer() {
    this.isOpen = false;
    const box = document.getElementById("chat-window-box");
    if (box) {
      box.classList.add("scale-95", "opacity-0");
      setTimeout(() => box.classList.add("hidden"), 180);
    }
  },

  renderWidget() {
    if (document.getElementById("customer-chat-root")) return;

    const root = document.createElement("div");
    root.id = "customer-chat-root";
    root.className = "fixed bottom-5 right-5 z-40";
    root.innerHTML = `
      <button onclick="CustomerChat.toggleChat()" class="relative group w-14 h-14 rounded-full bg-gold-gradient text-black flex items-center justify-center shadow-xl shadow-yellow-500/30 hover:scale-110 transition-transform duration-200" title="My Item Chats with KD">
        <svg class="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.2" d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z"></path>
        </svg>
        <span class="customer-chat-unread-badge hidden absolute -top-1 -right-1 w-5 h-5 bg-red-600 rounded-full border-2 border-black flex items-center justify-center text-[10px] font-bold text-white">0</span>
        <span class="absolute right-16 top-3 bg-zinc-900 border border-yellow-500/30 text-yellow-300 text-xs px-2.5 py-1 rounded-lg whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none shadow-md">
          My Item Chats
        </span>
      </button>

      <div id="chat-window-box" class="hidden fixed bottom-24 right-4 sm:right-5 w-[92vw] sm:w-96 max-w-[410px] h-[540px] bg-[#14141a] border border-yellow-500/40 rounded-2xl shadow-2xl flex flex-col overflow-hidden transition-all duration-200 z-50">
        <!-- Header & Body rendered dynamically -->
      </div>
    `;
    document.body.appendChild(root);
  },

  renderBody() {
    const box = document.getElementById("chat-window-box");
    if (!box) return;

    const identity = window.Auth?.getCustomerChatIdentity();

    if (this.view === "inbox") {
      box.innerHTML = `
        <div class="bg-gradient-to-r from-black via-zinc-900 to-black p-4 border-b border-yellow-500/20 flex items-center justify-between">
          <div class="flex items-center gap-2.5">
            <div class="w-9 h-9 rounded-full bg-gold-gradient text-black font-black flex items-center justify-center">KD</div>
            <div>
              <h4 class="font-bold text-white text-sm">My Item Chats</h4>
              <p class="text-[10px] text-emerald-400">🔒 Private between you & KD only</p>
            </div>
          </div>
          <button onclick="CustomerChat.closeDrawer()" class="text-zinc-400 hover:text-white p-1">✕</button>
        </div>

        <div class="flex-1 overflow-y-auto p-3 space-y-2.5 bg-[#0d0d12]">
          ${!window.Auth?.currentUser ? `
            <div class="bg-yellow-400/10 border border-yellow-500/30 rounded-xl p-2.5 text-[11px] text-yellow-200 flex items-center justify-between gap-2">
              <span>Sign in so your private item chats stay synced across devices.</span>
              <button onclick="Auth.openAuthModal('login')" class="px-2.5 py-1 bg-yellow-400 text-black font-bold rounded-lg whitespace-nowrap">Sign In</button>
            </div>
          ` : ""}

          ${this.chats.length === 0 ? `
            <div class="text-center py-14 px-4">
              <div class="w-12 h-12 mx-auto rounded-full bg-yellow-400/10 border border-yellow-500/30 flex items-center justify-center text-yellow-400 text-xl mb-3">💬</div>
              <h5 class="text-sm font-bold text-white mb-1">No item chats yet</h5>
              <p class="text-xs text-zinc-400 leading-relaxed">
                Tap any item in the store and press <b class="text-yellow-300">"Chat with KD"</b> to start a private conversation about that item.
              </p>
            </div>
          ` : this.chats.map((c) => `
            <button onclick="CustomerChat.openExistingChat('${c.id}')" class="w-full text-left flex items-center gap-3 p-2.5 rounded-xl bg-[#161620] hover:bg-[#1e1e2b] border ${c.unread_by_customer ? "border-yellow-400" : "border-zinc-800"} transition">
              <img src="${window.escapeHtml(c.product_image)}" alt="" class="w-12 h-12 rounded-lg object-cover bg-black flex-shrink-0">
              <div class="flex-1 min-w-0">
                <div class="flex items-center justify-between gap-2">
                  <span class="text-xs font-bold text-white truncate">${window.escapeHtml(c.product_title)}</span>
                  ${c.unread_by_customer ? `<span class="px-1.5 py-0.5 rounded bg-yellow-400 text-black text-[9px] font-black">NEW</span>` : ""}
                </div>
                <span class="text-[11px] text-yellow-400 font-semibold">GH₵ ${(Number(c.product_price) || 0).toFixed(2)}</span>
                <p class="text-[11px] text-zinc-400 truncate mt-0.5">${window.escapeHtml(c.last_message || "Tap to view or send message")}</p>
              </div>
            </button>
          `).join("")}
        </div>
      `;
      return;
    }

    // Thread View for a specific item
    const chat = this.activeChat;
    if (!chat) {
      this.view = "inbox";
      this.renderBody();
      return;
    }

    box.innerHTML = `
      <!-- Thread Header -->
      <div class="bg-gradient-to-r from-black via-zinc-900 to-black p-3 border-b border-yellow-500/20">
        <div class="flex items-center justify-between mb-2">
          <button onclick="CustomerChat.openInbox()" class="text-xs font-bold text-yellow-400 hover:text-yellow-300 flex items-center gap-1">
            <span>← All Item Chats</span>
            ${this.chats.length > 1 ? `<span class="text-zinc-500">(${this.chats.length})</span>` : ""}
          </button>
          <div class="flex items-center gap-2">
            <span class="text-[10px] text-emerald-400 bg-emerald-500/10 border border-emerald-500/30 px-2 py-0.5 rounded-full">🔒 Private</span>
            <button onclick="CustomerChat.closeDrawer()" class="text-zinc-400 hover:text-white px-1">✕</button>
          </div>
        </div>

        <div class="flex items-center gap-2.5 bg-black/60 border border-zinc-800 rounded-xl p-2">
          <img src="${window.escapeHtml(chat.product_image)}" alt="" class="w-10 h-10 rounded-lg object-cover flex-shrink-0">
          <div class="min-w-0 flex-1">
            <div class="text-xs font-bold text-white truncate">${window.escapeHtml(chat.product_title)}</div>
            <div class="text-[11px] text-yellow-400 font-bold">GH₵ ${(Number(chat.product_price) || 0).toFixed(2)}</div>
          </div>
        </div>
      </div>

      <!-- Message Stream -->
      <div id="chat-stream-container" class="flex-1 p-3.5 overflow-y-auto space-y-2.5 bg-[#0d0d12]">
        ${this.activeMessages.length === 0 ? `
          <div class="text-center py-8 px-3">
            <p class="text-xs text-zinc-400">
              Ask KD anything about <b class="text-white">${window.escapeHtml(chat.product_title)}</b>.<br>
              Only you and KD can see this chat.
            </p>
          </div>
        ` : this.activeMessages.map((m) => {
          const isCustomer = m.sender_role === "customer";
          return `
            <div class="flex ${isCustomer ? "justify-end" : "justify-start"}">
              <div class="${isCustomer
                ? "bg-yellow-500/20 border border-yellow-500/40 text-yellow-100 rounded-2xl rounded-tr-none"
                : "bg-zinc-800 border border-zinc-700 text-white rounded-2xl rounded-tl-none"
              } px-3.5 py-2 max-w-[85%] text-xs shadow">
                <div class="text-[10px] font-bold mb-0.5 ${isCustomer ? "text-yellow-400" : "text-emerald-400"}">
                  ${isCustomer ? window.escapeHtml(identity?.name || "You") : "KD's Business Hub"}
                </div>
                <p class="whitespace-pre-wrap break-words">${window.escapeHtml(m.message)}</p>
                <div class="text-[9px] text-zinc-500 mt-1 text-right">
                  ${new Date(m.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                </div>
              </div>
            </div>
          `;
        }).join("")}
      </div>

      <!-- Send Message Form -->
      <form onsubmit="CustomerChat.handleSendThreadMessage(event)" class="p-3 bg-[#14141a] border-t border-zinc-800 flex gap-2">
        <input type="text" id="chat-thread-input" placeholder="Message KD about this item..." required class="flex-1 bg-black/70 border border-zinc-700 focus:border-yellow-400 rounded-xl px-3 py-2 text-xs text-white placeholder-zinc-500 focus:outline-none">
        <button type="submit" class="bg-gold-gradient text-black font-extrabold px-4 py-2 rounded-xl text-xs hover:brightness-110 transition">
          Send
        </button>
      </form>
    `;

    const stream = document.getElementById("chat-stream-container");
    if (stream) stream.scrollTop = stream.scrollHeight;
  },

  async handleSendThreadMessage(e) {
    e.preventDefault();
    if (!this.activeChat) return;
    const input = document.getElementById("chat-thread-input");
    const text = input?.value.trim();
    if (!text) return;

    const identity = window.Auth?.getCustomerChatIdentity();
    input.value = "";

    await window.KD_DB.sendProductChatMessage({
      chatId: this.activeChat.id,
      senderRole: "customer",
      senderId: identity.id,
      message: text
    });

    this.activeMessages = await window.KD_DB.getProductChatMessages(
      this.activeChat.id,
      identity.id,
      false
    );
    this.chats = await window.KD_DB.getMyProductChats(identity.id);
    this.renderBody();
  }
};

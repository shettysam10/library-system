// The URL of your Python server
const API_URL = "http://127.0.0.1:8000";

// --- FETCH AND DISPLAY BOOKS (WITH QUANTITY BADGES) ---
async function fetchBooks() {
    try {
        const response = await fetch(`${API_URL}/books`);
        const books = await response.json();
        const container = document.getElementById("books-container");
        container.innerHTML = ""; // Clear the loading text

        books.forEach(book => {
            const isAvailable = book.quantity > 0;
            const badgeClass = isAvailable ? "available" : "borrowed";
            const badgeText = isAvailable ? `${book.quantity} Copies Left` : "Out of Stock";
            
            const buttonHTML = isAvailable 
                ? `<button class="borrow-btn" onclick="borrowBook('${book.id}')">Borrow Book</button>` 
                : `<button class="borrow-btn" style="background-color: #CBD5E1; cursor: not-allowed;" disabled>Out of Stock</button>`;

            const card = `
                <div class="book-card">
                    <div>
                        <span class="status-badge ${badgeClass}">${badgeText}</span>
                        <h3 class="book-title">${book.title}</h3>
                        <p class="book-author">By ${book.author}</p>
                    </div>
                    ${buttonHTML}
                </div>
            `;
            container.innerHTML += card;
        });
    } catch (error) {
        console.error("Error fetching books:", error);
        document.getElementById("books-container").innerHTML = "<p style='color:red;'>Failed to load library catalog.</p>";
    }
}

// --- REAL-TIME SEARCH ---
function searchBooks() {
    const query = document.getElementById("search-bar").value.toLowerCase();
    const cards = document.querySelectorAll(".book-card");

    cards.forEach(card => {
        const title = card.querySelector(".book-title").innerText.toLowerCase();
        const author = card.querySelector(".book-author").innerText.toLowerCase();
        
        if (title.includes(query) || author.includes(query)) {
            card.style.display = "flex";
        } else {
            card.style.display = "none";
        }
    });
}

// --- BORROW LOGIC ---
function borrowBook(bookId) {
    document.getElementById("modal-book-id").value = bookId;
    document.getElementById("modal-overlay").style.display = "block"; // Turn on dark background
    document.getElementById("borrow-modal").style.display = "block"; // Turn on modal
}

function closeModal() {
    document.getElementById("modal-overlay").style.display = "none"; // Turn off dark background
    document.getElementById("borrow-modal").style.display = "none"; // Turn off modal
    document.getElementById("student-name").value = "";
    document.getElementById("student-roll").value = "";
}

async function submitBorrow() {
    const bookId = document.getElementById("modal-book-id").value;
    const studentName = document.getElementById("student-name").value;
    const studentRoll = document.getElementById("student-roll").value;

    // Basic validation
    if (!studentName || !studentRoll) {
        alert("Please fill in both name and roll number!");
        return;
    }

    // 1. THE UX LOCK: Grab the button and set it to Loading Mode
    const confirmBtn = document.querySelector(".btn-confirm");
    const originalText = confirmBtn.innerText; // Save the word "Confirm"
    
    confirmBtn.innerText = "Processing... ⏳";
    confirmBtn.disabled = true;
    confirmBtn.style.cursor = "wait";
    confirmBtn.style.opacity = "0.7";

    try {
        // 2. Make the API Call to Python
        const response = await fetch(`http://127.0.0.1:8000/books/${bookId}/borrow`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ 
                student_name: studentName, 
                roll_no: studentRoll 
            })
        });

        if (response.ok) {
            // Success! Close modal and refresh the books
            closeModal();
            fetchBooks();
        } else {
            const error = await response.json();
            alert("Error: " + (error.detail || "Failed to borrow"));
        }
    } catch (err) {
        console.error("Network Error:", err);
        alert("Could not connect to the server.");
    } finally {
        // 3. THE RESET: Always restore the button when finished
        confirmBtn.innerText = originalText;
        confirmBtn.disabled = false;
        confirmBtn.style.cursor = "pointer";
        confirmBtn.style.opacity = "1";
    }
}

// --- STAFF DASHBOARD LOGIC ---
async function fetchDashboard() {
    try {
        const response = await fetch(`${API_URL}/dashboard/active`);
        const transactions = await response.json();
        const tbody = document.getElementById("dashboard-table-body");
        tbody.innerHTML = ""; 

        transactions.forEach(txn => {
            const borrowDate = new Date(txn.borrow_date).toLocaleDateString();
            const dueDate = new Date(txn.due_date).toLocaleDateString();
            
            const today = new Date();
            const due = new Date(txn.due_date);
            let fine = 0;
            
            if (today > due) {
                const diffTime = Math.abs(today - due);
                const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)); 
                fine = diffDays * 50;
            }

            const tr = document.createElement("tr");
            if (fine > 0) tr.style.backgroundColor = "#ffebee"; 

            tr.innerHTML = `
                <td><strong>${txn.books.title}</strong></td>
                <td>${txn.student_name}</td>
                <td>${txn.roll_no}</td>
                <td>${borrowDate}</td>
                <td style="color: ${fine > 0 ? 'red' : 'green'}; font-weight: bold;">${dueDate}</td>
                <td style="color: red; font-weight: bold;">₹${fine}</td>
                <td>
                    <button onclick="returnBook('${txn.book_id}')" 
                            style="background: #10B981; color: white; padding: 6px 12px; border: none; border-radius: 4px; cursor: pointer; font-weight: bold;">
                        Return
                    </button>
                </td>
            `;
            tbody.appendChild(tr);
        });
    } catch (error) {
        console.error("Error fetching dashboard:", error);
    }
}

async function returnBook(bookId) {
    if (!confirm("Are you sure you want to mark this book as returned?")) return;

    try {
        const response = await fetch(`${API_URL}/books/${bookId}/return`, {
            method: "PUT" 
        });
        if (response.ok) {
            fetchDashboard();   
        }
    } catch (error) {
        console.error("Error returning book:", error);
    }
}

// --- STAFF AUTHENTICATION ---
async function loginStaff() {
    const email = document.getElementById("staff-email").value;
    const password = document.getElementById("staff-password").value;

    try {
        const response = await fetch(`${API_URL}/login`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ email: email, password: password })
        });

        if (response.ok) {
            const data = await response.json();
            localStorage.setItem("staffToken", data.access_token);
            
            document.getElementById("login-section").style.display = "none";
            document.getElementById("staff-dashboard").style.display = "block";
            document.getElementById("login-error").style.display = "none";
            fetchDashboard(); 
        } else {
            document.getElementById("login-error").style.display = "block";
        }
    } catch (error) {
        console.error("Login error:", error);
    }
}

function logoutStaff() {
    localStorage.removeItem("staffToken");
    document.getElementById("login-section").style.display = "block";
    document.getElementById("staff-dashboard").style.display = "none";
    document.getElementById("staff-email").value = "";
    document.getElementById("staff-password").value = "";
}

// --- PAGE ROUTING LOGIC ---
// 1. If we are on the Student Catalog page (index.html)
if (document.getElementById("books-container")) {
    fetchBooks();
}

// 2. If we are on the Staff Portal page (staff.html)
if (document.getElementById("login-section")) {
    const token = localStorage.getItem("staffToken");
    if (token) {
        document.getElementById("login-section").style.display = "none";
        document.getElementById("staff-dashboard").style.display = "block";
        fetchDashboard();
    }
}
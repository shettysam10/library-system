from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
import os
from dotenv import load_dotenv
from supabase import create_client, Client
from pydantic import BaseModel
from datetime import datetime, timedelta, timezone

load_dotenv()

app = FastAPI()

@app.get("/ping")
def ping_test():
    return {"message": "PYTHON IS ALIVE!"}

# --- NEW: Add CORS Middleware ---
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Allows any local frontend to connect
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
# --------------------------------
url: str = os.environ.get("SUPABASE_URL")
key: str = os.environ.get("SUPABASE_KEY")
supabase: Client = create_client(url, key)


# Define what data we expect from the frontend
class BookCreate(BaseModel):
    title: str
    author: str
    isbn: str = ""

class BorrowRequest(BaseModel):
    student_name: str
    roll_no: str
class LoginRequest(BaseModel):
    email: str
    password: str

@app.get("/")
def read_root():
    return {"message": "Library API is running!"}

# ... (Keep your @app.get("/books") code down here!)
@app.get("/books")
def get_books():
    print("🚨 THE BROWSER JUST KNOCKED ON THE DOOR!") # <--- ADD THIS LINE
    
    # Your existing supabase code is here...
    response = supabase.table("books").select("*").execute()
    print("✅ SUPABASE ANSWERED!") # <--- ADD THIS LINE TOO
    
    return response.data

@app.post("/books")
def add_book(book: BookCreate):
    # Prepare the data for Supabase
    new_book = {
        "title": book.title, 
        "author": book.author, 
        "isbn": book.isbn, 
        "status": "available"
    }
    
    # Insert the record into the 'books' table
    response = supabase.table("books").insert(new_book).execute()
    return response.data
# Updated Route to borrow a book
@app.post("/books/{book_id}/borrow")
def borrow_book(book_id: str, request: BorrowRequest):
    # 1. Fetch the book to check quantity
    book_response = supabase.table("books").select("*").eq("id", book_id).execute()
    book = book_response.data[0]
    
    # 2. Check if we have copies left!
    if book['quantity'] <= 0:
        raise HTTPException(status_code=400, detail="Out of stock!")
        
    # 3. Deduct 1 from the quantity
    supabase.table("books").update({"quantity": book['quantity'] - 1}).eq("id", book_id).execute()
    
    # 4. Record the transaction (NOW WITH BORROW_DATE!)
    now = datetime.now()
    supabase.table("transactions").insert({
        "book_id": book_id,
        "student_name": request.student_name,
        "roll_no": request.roll_no,
        "borrow_date": now.isoformat(), 
        "due_date": (now + timedelta(days=14)).isoformat(),
        "status": "active"
    }).execute()
    
    return {"message": "Book borrowed successfully!"}

@app.put("/books/{book_id}/return")
def return_book(book_id: str):
    # 1. Mark transaction as returned
    supabase.table("transactions").update({
        "status": "returned", 
        "return_date": datetime.now().isoformat()
    }).eq("book_id", book_id).eq("status", "active").execute()
    
    # 2. Add 1 back to the book's quantity
    book_data = supabase.table("books").select("quantity").eq("id", book_id).execute()
    current_qty = book_data.data[0]['quantity']
    supabase.table("books").update({"quantity": current_qty + 1}).eq("id", book_id).execute()
    
    return {"message": "Returned successfully"}
@app.get("/analytics/active")
def get_active_analytics():
    # Ask Supabase to count exactly how many transactions are marked as "active"
    response = supabase.table("transactions").select("*", count="exact").eq("status", "active").execute()
    
    # Supabase returns a 'count' property when we ask for count="exact"
    return {"active_borrowers": response.count}
# Route to fetch data for the Staff Dashboard
@app.get("/dashboard/active")
def get_active_transactions():
    # Fetches active transactions and joins the book title from the books table
    response = supabase.table("transactions").select("*, books(title)").eq("status", "active").execute()
    return response.data
# Route to handle Staff Login
@app.post("/login")
def login(request: LoginRequest):
    try:
        # Ask Supabase to verify the password
        response = supabase.auth.sign_in_with_password({
            "email": request.email,
            "password": request.password
        })
        # If successful, hand the VIP token back to the frontend
        return {"access_token": response.session.access_token}
    except Exception as e:
        # If the password is wrong, block them
        raise HTTPException(status_code=401, detail="Invalid email or password")
    
    
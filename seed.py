import os
import random
from dotenv import load_dotenv
from supabase import create_client, Client

# Load environment variables
load_dotenv()

url: str = os.environ.get("SUPABASE_URL")
key: str = os.environ.get("SUPABASE_KEY")
supabase: Client = create_client(url, key)

# Arrays to generate realistic tech and engineering books
subjects = [
    "Data Structures", "Machine Learning", "Web Development", 
    "Artificial Intelligence", "Cybersecurity", "Cloud Computing", 
    "Software Engineering", "Operating Systems", "Computer Networks", 
    "Database Management", "Mobile App Architecture", "Financial Markets & Algorithms"
]

modifiers = [
    "in Python", "for Beginners", "A Modern Approach", 
    "in Java", "Masterclass", "Principles and Practices", 
    "Handbook", "with Kotlin", "Fundamentals", "Advanced Techniques"
]

authors_first = ["Alan", "Grace", "Linus", "Ada", "Tim", "Margaret", "Dennis", "Bjarne", "James", "Guido"]
authors_last = ["Turing", "Hopper", "Torvalds", "Lovelace", "Berners-Lee", "Hamilton", "Ritchie", "Stroustrup", "Gosling", "van Rossum"]

print("Generating 100 books...")
books_to_insert = []

# Loop 100 times to create 100 unique books
for i in range(100):
    title = f"{random.choice(subjects)}: {random.choice(modifiers)}"
    author = f"{random.choice(authors_first)} {random.choice(authors_last)}"
    isbn = f"978-{random.randint(1000000000, 9999999999)}"
    
    # We append to our list using your current database structure
    books_to_insert.append({
        "title": title,
        "author": author,
        "isbn": isbn,
        "status": "available"
    })

print("Uploading to Supabase...")

# Supabase allows us to insert the entire list of 100 dictionaries in a single command!
response = supabase.table("books").insert(books_to_insert).execute()

print("Success! 100 books have been added to your database.")
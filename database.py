import datetime as dt

from sqlalchemy import Boolean, Column, DateTime, Integer, String, create_engine
from sqlalchemy.orm import declarative_base, sessionmaker

DATABASE_URL = "sqlite:///./appointments.db"

engine = create_engine(DATABASE_URL, connect_args={"check_same_thread": False})

Sessionlocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

base = declarative_base()

class PatientUser(base):
    __tablename__ = "patient_users"

    id = Column(Integer, primary_key=True, index=True)
    patient_name = Column(String, unique=True, index=True)
    password = Column(String)

class Appointment(base):
    __tablename__ = "appointments"

    id = Column(Integer, primary_key=True, index=True)
    patient_name = Column(String, index=True)
    reason = Column(String, nullable=True)
    start_time = Column(DateTime, index=True)
    canceled = Column(Boolean, default=False)
    created_at = Column(DateTime, default=dt.datetime.utcnow)

def init_db():
    base.metadata.create_all(bind=engine)

def get_db():    
    db = Sessionlocal()
    try:
        yield db
    finally:
        db.close()

init_db()
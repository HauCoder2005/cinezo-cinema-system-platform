from .base import TextEnum

# Enum - ROLE app 
class Role(TextEnum):
    ADMIN = "ADMIN"
    CLIENT = "CLIENT"
    STAFF = "STAFF"
    MANAGER = "MANAGER"


# Enum for Agents -> dashboard
class Agent(TextEnum):
    CUSTOMER = "customer"
    BUSINESS = "business"

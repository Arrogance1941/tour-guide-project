import os
from flask import Flask, request, jsonify, send_from_directory
from flask_sqlalchemy import SQLAlchemy
from flask_cors import CORS
from flask_jwt_extended import (
    JWTManager, create_access_token, create_refresh_token,
    jwt_required, get_jwt_identity
)
from flask_limiter import Limiter
from flask_limiter.util import get_remote_address
from datetime import datetime, timedelta
from werkzeug.security import generate_password_hash, check_password_hash
from werkzeug.utils import secure_filename

app = Flask(__name__)
CORS(app)

app.config['SQLALCHEMY_DATABASE_URI'] = 'mysql+pymysql://root:@localhost/tour_guide_db'
app.config['SQLALCHEMY_TRACK_MODIFICATIONS'] = False
app.config['JWT_SECRET_KEY'] = os.environ.get('JWT_SECRET_KEY', 'guideave-dev-secret-change-in-production-min-32-chars')
app.config['JWT_ACCESS_TOKEN_EXPIRES'] = timedelta(minutes=15)
app.config['JWT_REFRESH_TOKEN_EXPIRES'] = timedelta(days=30)
app.config['JWT_DECODE_ALGORITHMS'] = ['HS256']
app.config['MAX_CONTENT_LENGTH'] = 5 * 1024 * 1024  # 5 MB upload limit

UPLOAD_FOLDER = os.path.join(os.path.dirname(__file__), 'uploads')
os.makedirs(UPLOAD_FOLDER, exist_ok=True)
app.config['UPLOAD_FOLDER'] = UPLOAD_FOLDER

db = SQLAlchemy(app)
jwt = JWTManager(app)
limiter = Limiter(get_remote_address, app=app, default_limits=[])


class User(db.Model):
    __tablename__ = 'Users'
    id = db.Column(db.Integer, primary_key=True)
    username = db.Column(db.String(100), nullable=False, unique=True)
    email = db.Column(db.String(100), nullable=False, unique=True)
    password = db.Column(db.String(255), nullable=False)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)


class TourGuide(db.Model):
    __tablename__ = 'Tour_Guides'
    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(100), nullable=False)
    email = db.Column(db.String(100), nullable=False)
    contact = db.Column(db.String(15), nullable=False)
    busy_dates = db.Column(db.Text, nullable=True)
    category = db.Column(db.String(100), nullable=True)
    languages = db.Column(db.Text, nullable=True)
    profile_picture = db.Column(db.String(255), nullable=True)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    user_id = db.Column(db.Integer, db.ForeignKey('Users.id'), nullable=False)
    user = db.relationship('User', backref=db.backref('tour_guides', lazy=True))


with app.app_context():
    db.create_all()


@app.route('/signup', methods=['POST'])
@limiter.limit("3 per minute")
def signup():
    data = request.json
    username = data['username']
    email = data['email']
    password = generate_password_hash(data['password'], method='pbkdf2:sha256')

    user_exists = User.query.filter((User.username == username) | (User.email == email)).first()
    if user_exists:
        return jsonify({'message': 'User already exists!'}), 400

    new_user = User(username=username, email=email, password=password)
    db.session.add(new_user)
    db.session.commit()

    new_tour_guide = TourGuide(
        name='', email=email, contact='', busy_dates=None, user_id=new_user.id
    )
    db.session.add(new_tour_guide)
    db.session.commit()

    access_token = create_access_token(identity=str(new_user.id))
    refresh_token = create_refresh_token(identity=str(new_user.id))
    return jsonify({
        'message': 'Account created successfully!',
        'user_id': new_user.id,
        'username': username,
        'access_token': access_token,
        'refresh_token': refresh_token,
    }), 201


@app.route('/login', methods=['POST'])
@limiter.limit("5 per minute")
def login():
    data = request.json
    username = data['username']
    password = data['password']

    user = User.query.filter_by(username=username).first()
    if not user or not check_password_hash(user.password, password):
        return jsonify({'message': 'Invalid username or password!'}), 401

    access_token = create_access_token(identity=str(user.id))
    refresh_token = create_refresh_token(identity=str(user.id))
    return jsonify({
        'message': 'Login successful!',
        'user_id': user.id,
        'username': user.username,
        'access_token': access_token,
        'refresh_token': refresh_token,
    })


@app.route('/refresh', methods=['POST'])
@jwt_required(refresh=True)
def refresh():
    user_id = get_jwt_identity()
    access_token = create_access_token(identity=user_id)
    return jsonify(access_token=access_token)


@app.route('/tour_guides', methods=['GET'])
@jwt_required()
def get_tour_guides():
    user_id = int(get_jwt_identity())
    tour_guides = TourGuide.query.filter_by(user_id=user_id).all()
    return jsonify([{
        'id': tg.id,
        'name': tg.name,
        'email': tg.email,
        'contact': tg.contact,
        'busy_dates': tg.busy_dates.split(',') if tg.busy_dates else [],
        'category': tg.category or '',
        'languages': tg.languages or '',
        'profile_picture': tg.profile_picture or None,
        'user_id': tg.user_id,
    } for tg in tour_guides])


@app.route('/tour_guide', methods=['POST'])
@jwt_required()
def add_tour_guide():
    user_id = int(get_jwt_identity())
    data = request.json
    new_tour_guide = TourGuide(
        name=data['name'],
        email=data['email'],
        contact=data['contact'],
        busy_dates=','.join(data['busy_dates']) if 'busy_dates' in data else None,
        user_id=user_id,
    )
    db.session.add(new_tour_guide)
    db.session.commit()
    return jsonify({'message': 'Tour guide added successfully!'})


@app.route('/tour_guide/<int:id>', methods=['PUT'])
@jwt_required()
def update_tour_guide(id):
    user_id = int(get_jwt_identity())
    data = request.json
    tour_guide = TourGuide.query.get(id)
    if not tour_guide:
        return jsonify({'message': 'Tour guide not found!'}), 404
    if tour_guide.user_id != user_id:
        return jsonify({'message': 'Unauthorized access!'}), 403

    tour_guide.name = data.get('name', tour_guide.name)
    tour_guide.email = data.get('email', tour_guide.email)
    tour_guide.contact = data.get('contact', tour_guide.contact)
    tour_guide.busy_dates = ','.join(data['busy_dates']) if 'busy_dates' in data else tour_guide.busy_dates
    if 'category' in data:
        tour_guide.category = data['category']
    if 'languages' in data:
        langs = data['languages']
        tour_guide.languages = ','.join(langs) if isinstance(langs, list) else langs

    db.session.commit()
    return jsonify({'message': 'Tour guide updated successfully!'})


@app.route('/tour_guide/<int:id>', methods=['DELETE'])
@jwt_required()
def delete_tour_guide(id):
    user_id = int(get_jwt_identity())
    tour_guide = TourGuide.query.get(id)
    if not tour_guide:
        return jsonify({'message': 'Tour guide not found!'}), 404
    if tour_guide.user_id != user_id:
        return jsonify({'message': 'Unauthorized access!'}), 403

    db.session.delete(tour_guide)
    db.session.commit()
    return jsonify({'message': 'Tour guide deleted successfully!'})


@app.route('/upload_profile_picture/<int:guide_id>', methods=['POST'])
@jwt_required()
def upload_profile_picture(guide_id):
    user_id = int(get_jwt_identity())
    tour_guide = TourGuide.query.get(guide_id)
    if not tour_guide:
        return jsonify({'message': 'Guide not found'}), 404
    if tour_guide.user_id != user_id:
        return jsonify({'message': 'Unauthorized'}), 403
    if 'file' not in request.files:
        return jsonify({'message': 'No file provided'}), 400
    file = request.files['file']
    if file.filename == '':
        return jsonify({'message': 'No file selected'}), 400
    filename = secure_filename(f'profile_{guide_id}.jpg')
    file.save(os.path.join(app.config['UPLOAD_FOLDER'], filename))
    tour_guide.profile_picture = filename
    db.session.commit()
    return jsonify({'message': 'Profile picture uploaded', 'filename': filename})


@app.route('/uploads/<filename>')
def serve_upload(filename):
    return send_from_directory(app.config['UPLOAD_FOLDER'], filename)


if __name__ == '__main__':
    app.run(host="0.0.0.0", port=5000, debug=False)
